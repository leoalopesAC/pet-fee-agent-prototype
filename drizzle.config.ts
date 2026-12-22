import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";
config({ path: ".env.local", quiet: true });

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    host: process.env.DB_HOST ?? "127.0.0.1",
    port: Number(process.env.DB_PORT ?? 5433),
    user: process.env.DB_USER ?? "app",
    password: process.env.DB_PASSWORD!,
    database: process.env.DB_NAME ?? "petfee",
    ssl: false,
  },
});
