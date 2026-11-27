import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  pageExtensions:
    process.env.NODE_ENV === "development"
      ? ["dev.tsx", "tsx", "ts", "jsx", "js"]
      : ["tsx", "ts", "jsx", "js"],
  agentRules: false,
  serverExternalPackages: [
    "@metaplex-foundation/umi-bundle-defaults",
    "@metaplex-foundation/mpl-core",
    "@metaplex-foundation/mpl-toolbox",
    "@solana/web3.js",
  ],
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=()",
          },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
        ],
      },
    ];
  },
};

export default config;
