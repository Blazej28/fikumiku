import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The PDF route embeds a font that supports Polish letters.
  outputFileTracingIncludes: {
    "/api/projects/[id]/pdf": ["./assets/fonts/**"],
    "/api/projects/[id]/email": ["./assets/fonts/**"],
    "/api/books/[id]/svg": ["./assets/fonts/**"],
  },
  serverExternalPackages: ["sharp"],
};

export default nextConfig;
