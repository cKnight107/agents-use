export const aiSdkPackageSkeleton = {
  workspace: "@agents-use/ai-sdk",
  purpose: "Mastra runtime adapters, AI SDK bridges, and stream normalization helpers.",
  implementedTasks: ["P0-07", "P1-01"]
} as const;

export * from "./mastra-gateway";
export * from "./mastra-stream";
