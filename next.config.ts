import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Use standalone in Docker/Cloud Run via process.env.DOCKER_BUILD === "1"
  output: process.env.DOCKER_BUILD === "1" ? "standalone" : undefined,
  turbopack: {
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
