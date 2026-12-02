import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fonts with Polish letters: embedded in PDFs and used for the child's name on pages.
  outputFileTracingIncludes: {
    "/api/**": ["./assets/fonts/**"],
  },
  serverExternalPackages: ["sharp"],
};

export default nextConfig;
