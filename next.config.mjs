/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // Sur notre propre serveur (Docker), on construit une version autonome et légère.
  ...(process.env.BUILD_STANDALONE === "1" ? { output: "standalone" } : {}),
  images: { formats: ["image/avif", "image/webp"] },
  async headers() {
    // HTTPS obligatoire pendant deux ans (le serveur redirige déjà http vers https), et protections de base.
    const securite = [
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      // Défense en profondeur qui ne gêne ni Next.js ni les pixels : pas d'objets, pas de <base> détourné,
      // formulaires seulement vers ce site ou en https, pas d'intégration du site ailleurs.
      { key: "Content-Security-Policy", value: "object-src 'none'; base-uri 'self'; form-action 'self' https:; frame-ancestors 'self'; upgrade-insecure-requests" },
    ];
    return [{ source: "/:path*", headers: securite }];
  },
  experimental: {
    serverActions: { bodySizeLimit: "2mb" },
  },
};

export default nextConfig;
