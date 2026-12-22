import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // LangChain and the Postgres driver load optional modules at run time; let Node load them instead of bundling.
  serverExternalPackages: ["langsmith", "@langchain/core", "@langchain/langgraph", "@langchain/langgraph-checkpoint-postgres", "@langchain/openrouter", "pg"],
  output: "standalone",
  partialPrefetching: true,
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
