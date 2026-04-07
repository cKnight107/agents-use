export const apiAppModule = {
  workspace: "@agents-use/api",
  purpose: "Product API entry for health checks, product-domain endpoints, and runtime integration.",
  implementedTasks: ["P0-05", "P0-07", "P1-01", "P2-02"]
} as const;

export * from "./app";
export * from "./artifact-actions";
export * from "./server";
