import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  turbopack: {
    // Explicitly set the Turbopack root to this app's working directory.
    // This avoids incorrect workspace-root inference (e.g., picking up a lockfile outside)
    // and prevents non-ASCII path segments from leaking into output identifiers.
    root: process.cwd(),
  },
};

export default nextConfig;
