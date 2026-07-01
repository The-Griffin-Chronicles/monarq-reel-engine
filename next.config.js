/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Allow fal-hosted video/image URLs to be embedded.
  async headers() {
    return [];
  },
};

module.exports = nextConfig;
