import { defineConfig } from "prisma/config";
import { getDatabaseUrl } from "./src/config/database.config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "npm run seed:demo",
  },
  datasource: {
    url: getDatabaseUrl(),
  },
});