import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// CSP adapted for the Next.js App Router. `'unsafe-inline'` in script-src is
// required: the App Router bootstraps via inline RSC payload scripts and Next
// has no static nonce mechanism — the strict nonce-based alternative needs
// dynamic rendering behind a proxy, out of scope for this single-unit
// deployment.
const cspHeader = `
    default-src 'self';
    base-uri 'self';
    connect-src 'self' https://*.supabase.co;
    font-src 'self' https: data:;
    form-action 'self';
    frame-ancestors 'self';
    frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com;
    img-src 'self' data: https: blob:;
    object-src 'none';
    script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""};
    script-src-attr 'none';
    style-src 'self' https: 'unsafe-inline';
`;

const securityHeaders = [
  { key: "Content-Security-Policy", value: cspHeader.replace(/\n/g, "") },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

const nextConfig: NextConfig = {
  // Don't advertise the server via the default X-Powered-By response header.
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
