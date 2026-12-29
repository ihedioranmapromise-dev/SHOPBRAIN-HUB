import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { hashPin } from "@/lib/operator";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const shopId = String(body.shopId || "");
    const staffId = String(body.staffId || "");
    const password = String(body.password || "");

    if (!shopId || !staffId || !password) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!url || !anon) {
      return NextResponse.json({ error: "Server config missing" }, { status: 500 });
    }

    // Prefer service role for independent staff auth users
    if (serviceKey) {
      const admin = createClient(url, serviceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      const { data: staff, error } = await admin
        .from("shop_staff")
        .select("id, display_name, pin_hash, active, permissions, auth_user_id, auth_email, shop_id")
        .eq("id", staffId)
        .eq("shop_id", shopId)
        .maybeSingle();

      if (error || !staff || !staff.active) {
        return NextResponse.json({ error: "Staff not found" }, { status: 401 });
      }
      if (hashPin(password) !== staff.pin_hash) {
        return NextResponse.json({ error: "Wrong password" }, { status: 401 });
      }

      const email =
        staff.auth_email ||
        `staff-${staff.id.replace(/-/g, "").slice(0, 16)}@staff.shopbrain.local`;

      let userId = staff.auth_user_id as string | null;

      if (!userId) {
        const { data: created, error: createErr } = await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: {
            staff_id: staff.id,
            shop_id: shopId,
            display_name: staff.display_name,
          },
        });
        if (createErr || !created.user) {
          // Maybe exists — try update password path
          const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
          const found = list?.users?.find((u) => u.email === email);
          if (!found) {
            return NextResponse.json(
              { error: createErr?.message || "Could not create staff login" },
              { status: 500 }
            );
          }
          userId = found.id;
          await admin.auth.admin.updateUserById(found.id, { password });
        } else {
          userId = created.user.id;
        }

        await admin
          .from("shop_staff")
          .update({ auth_user_id: userId, auth_email: email })
          .eq("id", staff.id);

        // Membership so RLS works
        await admin.from("shop_members").upsert(
          {
            shop_id: shopId,
            user_id: userId,
            role: "staff",
            display_name: staff.display_name,
            permissions: staff.permissions,
          },
          { onConflict: "shop_id,user_id" }
        );
      } else {
        await admin.auth.admin.updateUserById(userId, { password });
      }

      // Client will sign in with email+password
      return NextResponse.json({
        ok: true,
        email,
        password,
        staffId: staff.id,
        displayName: staff.display_name,
        permissions: staff.permissions,
        shopId,
      });
    }

    // No service role: client-side verification only (shared device mode)
    return NextResponse.json({
      ok: true,
      mode: "local",
      message:
        "Add SUPABASE_SERVICE_ROLE_KEY in Vercel for independent staff login. Until then use name+password on a device already signed in as the shop.",
      staffId,
      shopId,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Login failed" },
      { status: 500 }
    );
  }
}
