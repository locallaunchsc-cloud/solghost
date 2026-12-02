import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { APP_NAME, APP_TAGLINE } from "@/lib/brand";
import { SocialCard } from "@/lib/social-card";

export const alt = `${APP_NAME}. ${APP_TAGLINE}. Signed on your phone, carried over Bluetooth, settled on Solana.`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const [regular, bold] = await Promise.all([
    readFile(join(process.cwd(), "assets/fonts/Syne-Regular.ttf")),
    readFile(join(process.cwd(), "assets/fonts/Syne-Bold.ttf")),
  ]);

  return new ImageResponse(<SocialCard />, {
    ...size,
    fonts: [
      { name: "Syne", data: regular, style: "normal", weight: 500 },
      { name: "Syne", data: bold, style: "normal", weight: 700 },
    ],
  });
}
