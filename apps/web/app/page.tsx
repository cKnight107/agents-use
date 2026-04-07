import { loadAgentEntryListForPage } from "../src/agent-entries-server";
import { AgentsLandingScreen } from "../src/site-shell";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const pageData = await loadAgentEntryListForPage();

  return (
    <AgentsLandingScreen
      initialEntries={pageData.entries}
      initialErrorMessage={pageData.errorMessage}
    />
  );
}
