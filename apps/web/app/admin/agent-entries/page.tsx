import { loadAdminPageData } from "../../../src/admin-server";
import { AdminScreen } from "../../../src/site-shell";

export const dynamic = "force-dynamic";

export default async function AdminAgentEntriesPage() {
  const pageData = await loadAdminPageData();

  return (
    <AdminScreen
      agentEntries={pageData.agentEntries}
      workflowTargets={pageData.workflowTargets}
      errorMessage={pageData.errorMessage}
    />
  );
}
