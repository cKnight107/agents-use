export const webAppModule = {
  workspace: "@agents-use/web",
  purpose: "Primary web surface for agent discovery, run workspace, history, and embedded admin.",
  implementedTasks: ["P0-04", "P1-01", "P2-02"]
} as const;

export * from "./artifact-actions";
export * from "./agent-entries-api";
export * from "./mock-data";
