/** Visual: phone (owner) + laptop (desk) — same ShopBrain, two faces */
export function DeviceMockups() {
  return (
    <div className="relative w-full max-w-md mx-auto h-[280px] sm:h-[300px] select-none">
      {/* Laptop — desk */}
      <div className="absolute left-0 right-[18%] top-8 sm:top-6">
        <div className="rounded-t-lg bg-[#2a3544] border border-gray-600/80 shadow-2xl overflow-hidden">
          <div className="flex items-center gap-1 px-2 py-1.5 bg-[#1a222d]">
            <span className="h-1.5 w-1.5 rounded-full bg-red-400/80" />
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400/80" />
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/80" />
            <span className="ml-2 text-[9px] text-gray-400">💻 Desk · ShopBrain</span>
          </div>
          <div className="bg-[#f0f3f8] p-2.5 min-h-[120px]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold text-navy">Prime Gadgets</span>
              <span className="text-[9px] text-gold font-semibold">Today ₦128k</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {["📦 Stock", "🧾 Sale", "✅ Close"].map((t) => (
                <div
                  key={t}
                  className="rounded-md bg-white border border-gray-200 px-1 py-2 text-center text-[8px] font-medium text-navy shadow-sm"
                >
                  {t}
                </div>
              ))}
            </div>
            <div className="mt-2 space-y-1">
              <div className="h-2 rounded bg-white border border-gray-100 w-full" />
              <div className="h-2 rounded bg-white border border-gray-100 w-4/5" />
              <div className="h-2 rounded bg-gold/30 border border-gold/20 w-3/5" />
            </div>
          </div>
        </div>
        <div className="h-2 bg-[#3d4a5c] rounded-b-md mx-[-4%]" />
        <div className="h-1 bg-[#4a586c] rounded-b-lg mx-[10%]" />
      </div>

      {/* Phone — owner */}
      <div className="absolute right-0 bottom-0 w-[42%] max-w-[140px]">
        <div className="rounded-[1.25rem] border-[3px] border-gray-700 bg-navy-dark shadow-2xl overflow-hidden ring-1 ring-gold/20">
          <div className="flex justify-center pt-1.5 pb-1">
            <div className="h-1 w-8 rounded-full bg-gray-600" />
          </div>
          <div className="px-2 pb-3 pt-1 min-h-[160px]">
            <p className="text-[8px] text-gold font-semibold tracking-wide">📱 OWNER</p>
            <p className="text-[10px] text-white font-bold mt-0.5">Live stock</p>
            <div className="mt-2 space-y-1.5">
              <div className="rounded-md bg-white/10 px-1.5 py-1.5 flex justify-between">
                <span className="text-[8px] text-gray-300">Ankara · 40 yd</span>
                <span className="text-[8px] text-gold">🔒</span>
              </div>
              <div className="rounded-md bg-white/10 px-1.5 py-1.5 flex justify-between">
                <span className="text-[8px] text-gray-300">iPhone cases</span>
                <span className="text-[8px] text-emerald-300">✓</span>
              </div>
              <div className="rounded-md bg-gold/20 border border-gold/30 px-1.5 py-1.5">
                <span className="text-[8px] text-gold font-semibold">Approve the day</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
