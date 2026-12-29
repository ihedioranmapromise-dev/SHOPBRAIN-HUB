import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0f1a24",
          borderRadius: 8,
        }}
      >
        <div
          style={{
            fontSize: 18,
            color: "#34D399",
            fontWeight: 700,
            display: "flex",
          }}
        >
          ✓
        </div>
      </div>
    ),
    { ...size }
  );
}
