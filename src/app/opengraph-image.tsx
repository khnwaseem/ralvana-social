// The share card for every social.ralvana.com page (Open Graph, and X/Twitter which falls back to it).
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const alt = "Ralvana Social · Plan once, post everywhere";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  // Archivo ExtraBold (SIL Open Font License), the site's display face.
  const archivo = await readFile(join(process.cwd(), "src/assets/Archivo-ExtraBold.ttf"));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#F4F6FB", padding: 48, fontFamily: "Archivo" }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#FFFFFF", border: "6px solid #0F1B3D", boxShadow: "18px 18px 0 #0F1B3D", padding: "56px 64px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <svg width="72" height="72" viewBox="0 0 64 64">
              <rect width="64" height="64" rx="16" fill="#3B5BFD" />
              <path d="M22 47V17h12.5a8.5 8.5 0 0 1 0 17H22" stroke="#ffffff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              <path d="M34 34l9.5 13" stroke="#14B8A6" strokeWidth="7" strokeLinecap="round" fill="none" />
            </svg>
            <span style={{ fontSize: 44, color: "#0F1B3D" }}>Ralvana <span style={{ color: "#14B8A6", marginLeft: 14 }}>Social</span></span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <span style={{ fontSize: 66, color: "#0F1B3D", lineHeight: 1.05, textTransform: "uppercase" }}>Plan once.</span>
            <span style={{ fontSize: 66, color: "#3B5BFD", lineHeight: 1.05, textTransform: "uppercase" }}>Post everywhere.</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 22, color: "#3A4566" }}>
            <span>Instagram, Facebook, LinkedIn, YouTube, Pinterest</span>
            <span style={{ background: "#14B8A6", color: "#04201C", padding: "8px 18px", whiteSpace: "nowrap", flexShrink: 0 }}>social.ralvana.com</span>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Archivo", data: archivo, weight: 800, style: "normal" }] },
  );
}
