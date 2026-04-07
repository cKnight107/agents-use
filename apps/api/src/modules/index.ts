import { adminRouteModule } from "./admin/routes";
import { agentEntriesRouteModule } from "./agent-entries/routes";
import { healthRouteModule } from "./health/routes";
import { historyRouteModule } from "./history/routes";
import { createRuntimeRouteModule } from "./runtime/routes";
import { runsRouteModule } from "./runs/routes";

export const productRouteModules = [
  healthRouteModule,
  createRuntimeRouteModule(),
  agentEntriesRouteModule,
  runsRouteModule,
  historyRouteModule,
  adminRouteModule
] as const;
