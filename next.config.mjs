/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // Sur notre propre serveur (Docker), on construit une version autonome et légère.
  ...(process.env.BUILD_STANDALONE === "1" ? { output: "standalone" } : {}),
  experimental: {
    serverActions: { bodySizeLimit: "2mb" },
  },
};

export default nextConfig;
