import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

function loadRootPublicEnv(): Record<string, string> {
  const rootDir = path.resolve(__dirname, "../..");
  const collected: Record<string, string> = {};

  for (const filename of [".env", ".env.local"]) {
    const fullPath = path.join(rootDir, filename);
    if (!fs.existsSync(fullPath)) continue;

    const lines = fs.readFileSync(fullPath, "utf8").split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eqIdx = line.indexOf("=");
      if (eqIdx === -1) continue;
      const key = line.slice(0, eqIdx).trim();
      const val = line.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, "");
      if (key.startsWith("NEXT_PUBLIC_") || key === "ENABLE_DEMO_RBAC") {
        collected[key] = val;
      }
    }
  }

  return collected;
}

const publicEnv = loadRootPublicEnv();

const nextConfig: NextConfig = {
  reactStrictMode: true,
  distDir: process.env.NEXT_DIST_DIR || ".next",
  env: {
    NEXT_PUBLIC_API_URL:
      process.env.NEXT_PUBLIC_API_URL ||
      publicEnv.NEXT_PUBLIC_API_URL ||
      "http://localhost:8000",
    NEXT_PUBLIC_SUPABASE_URL:
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      publicEnv.NEXT_PUBLIC_SUPABASE_URL ||
      "",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      "",
    NEXT_PUBLIC_SUPABASE_ANON_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      "",
    NEXT_PUBLIC_MAPBOX_TOKEN:
      process.env.NEXT_PUBLIC_MAPBOX_TOKEN ||
      publicEnv.NEXT_PUBLIC_MAPBOX_TOKEN ||
      "",
    NEXT_PUBLIC_ENABLE_DEMO_RBAC:
      process.env.ENABLE_DEMO_RBAC ||
      publicEnv.ENABLE_DEMO_RBAC ||
      "true",
  },
};

export default nextConfig;
