/** @type {import('next').NextConfig} */
const nextConfig = {
  // Stop "next dev" from generating an AGENTS.md file in this folder.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
