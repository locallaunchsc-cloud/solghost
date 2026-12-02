import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: 32,
          height: 32,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#07060d",
        }}
      >
        <div
          style={{
            width: 14,
            height: 14,
            borderRadius: 99,
            backgroundColor: "#9945ff",
            display: "flex",
          }}
        />
        <div
          style={{
            width: 9,
            height: 9,
            borderRadius: 99,
            backgroundColor: "#14f195",
            marginLeft: -4,
            display: "flex",
          }}
        />
      </div>
    ),
    { ...size },
  );
}
