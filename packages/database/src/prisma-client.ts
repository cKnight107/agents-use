import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const currentFilePath = fileURLToPath(import.meta.url);
const packageRoot = resolve(dirname(currentFilePath), "..");

export const productDatabasePaths = {
  packageRoot,
  prismaSchema: resolve(packageRoot, "prisma/schema.prisma"),
  prismaMigrations: resolve(packageRoot, "prisma/migrations")
} as const;
