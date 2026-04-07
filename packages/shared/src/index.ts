export const sharedPackage = {
  workspace: "@agents-use/shared",
  purpose: "Shared contracts, schemas, constants, and DTO exports.",
  implementedTasks: ["P0-03", "P2-02"]
} as const;

export * from "./contracts";
export * from "./artifact-actions";
export * from "./runtime-schema";
