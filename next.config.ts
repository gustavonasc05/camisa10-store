import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  async redirects() {
    return [
      { source: "/conta.html", destination: "/conta", permanent: false },
      { source: "/rastreio.html", destination: "/rastreio", permanent: false },
      { source: "/pedido.html", destination: "/pedido", permanent: false },
      { source: "/admin.html", destination: "/admin", permanent: false },
      { source: "/trocas.html", destination: "/trocas", permanent: false },
      { source: "/privacidade.html", destination: "/privacidade", permanent: false },
      { source: "/termos.html", destination: "/termos", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        source: "/(admin|pedido|rastreio|conta)",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default nextConfig;
