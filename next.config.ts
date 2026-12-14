import type { NextConfig } from "next";

/** Edital em PDF: até 10 MB + sobrecarga do multipart/form-data. */
const UPLOAD_BODY_LIMIT = "11mb";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Módulo nativo (hash de senha) não deve ser empacotado pelo bundler.
  serverExternalPackages: ["@node-rs/argon2"],
  experimental: {
    serverActions: { bodySizeLimit: UPLOAD_BODY_LIMIT },
    // O proxy (/admin) armazena o corpo da requisição em memória até este limite.
    proxyClientMaxBodySize: UPLOAD_BODY_LIMIT,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
