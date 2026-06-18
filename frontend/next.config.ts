import type { NextConfig } from "next";

function getBackendOrigin(): string | undefined {
  const explicit = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL;
  if (explicit) return explicit.replace(/\/$/, "");

  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (apiUrl?.startsWith("http")) {
    return apiUrl.replace(/\/api\/v1\/?$/, "");
  }
  return undefined;
}

const backendOrigin = getBackendOrigin();

const nextConfig: NextConfig = {
  skipTrailingSlashRedirect: true,
  async rewrites() {
    if (backendOrigin) {
      return [
        {
          source: "/api/v1/:path*",
          destination: `${backendOrigin}/api/v1/:path*/`,
        },
      ];
    }
    return [
      {
        source: "/api/v1/:path*",
        destination: "http://127.0.0.1:6000/api/v1/:path*/",
      },
    ];
  },
  images: {
    remotePatterns: [
      { protocol: "http", hostname: "localhost", port: "6000", pathname: "/media/**" },
      { protocol: "http", hostname: "127.0.0.1", port: "6000", pathname: "/media/**" },
      ...(backendOrigin
        ? [
            {
              protocol: backendOrigin.startsWith("https") ? ("https" as const) : ("http" as const),
              hostname: new URL(backendOrigin).hostname,
              pathname: "/media/**",
            },
          ]
        : []),
    ],
  },
};

export default nextConfig;
