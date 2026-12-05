import type { NextConfig } from "next";

/*
 * Server Actions reject requests whose Origin doesn't match the Host header.
 * Preview proxies (e2b, Codespaces…) can rewrite Host, which silently breaks
 * every form — including the delete buttons. Whitelist the preview domains.
 */
const extraOrigins = (process.env.YAFTA_ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  serverExternalPackages: ["argon2"],
  experimental: {
    serverActions: {
      allowedOrigins: [
        "localhost:3000",
        "127.0.0.1:3000",
        "*.e2b.app",
        "**.e2b.app",
        "*.e2b.dev",
        "**.e2b.dev",
        ...extraOrigins,
      ],
    },
  },
};

export default nextConfig;
