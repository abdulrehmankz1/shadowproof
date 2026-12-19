import path from "node:path";
import type { NextConfig } from "next";

// A static site, so the report can live on GitHub Pages. PAGES_BASE_PATH is set by the deploy workflow.
const nextConfig: NextConfig = {
  output: "export",
  basePath: process.env.PAGES_BASE_PATH || undefined,
  images: { unoptimized: true },
  turbopack: {
    root: path.join(import.meta.dirname, "../.."),
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
