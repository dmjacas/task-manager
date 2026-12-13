/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export deployed to Firebase Hosting (see ADR-002).
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
};

export default nextConfig;
