export const databasePackage = {
  workspace: "@agents-use/database",
  purpose: "Prisma schema, migrations, and repositories for the product domain.",
  implementedTasks: ["P0-06", "P1-01"]
} as const;

export * from "./mappers";
export * from "./prisma-client";
export * from "./prisma-product-domain-database";
export * from "./product-domain-repository";
