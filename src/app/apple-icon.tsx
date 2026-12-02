import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: 180,
          height: 180,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#07060d",
        }}
      >
        <div
          style={{
            width: 72,
            height: 72,
            borderRadius: 99,
            backgroundColor: "#9945ff",
            display: "flex",
          }}
        />
        <div
          style={{
            width: 46,
            height: 46,
            borderRadius: 99,
            backgroundColor: "#14f195",
            marginLeft: -18,
            display: "flex",
          }}
        />
      </div>
    ),
    { ...size },
  );
}
