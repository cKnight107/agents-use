import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const [, , taskName] = process.argv;
const rootDir = process.cwd();
const workspaceRoots = ["apps", "packages"];

if (!taskName) {
  console.error("Usage: node scripts/workspace-task-runner.mjs <task>");
  process.exit(1);
}

const workspaceDirs = workspaceRoots.flatMap((workspaceRoot) => {
  const absoluteWorkspaceRoot = resolve(rootDir, workspaceRoot);

  if (!existsSync(absoluteWorkspaceRoot)) {
    return [];
  }

  return readdirSync(absoluteWorkspaceRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => resolve(absoluteWorkspaceRoot, entry.name));
});

const runnableWorkspaces = workspaceDirs
  .map((workspaceDir) => {
    const packageJsonPath = join(workspaceDir, "package.json");

    if (!existsSync(packageJsonPath)) {
      return null;
    }

    const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf8"));
    const scriptCommand = packageJson.scripts?.[taskName];

    if (!scriptCommand) {
      return null;
    }

    return {
      name: packageJson.name ?? workspaceDir,
      workspaceDir,
      scriptCommand
    };
  })
  .filter(Boolean)
  .sort((left, right) => left.name.localeCompare(right.name));

if (runnableWorkspaces.length === 0) {
  console.log(`No workspace scripts registered for "${taskName}".`);
  process.exit(0);
}

let failureCount = 0;

for (const workspace of runnableWorkspaces) {
  console.log(`\n> ${workspace.name} (${taskName})`);

  const result = spawnSync("/bin/zsh", ["-lc", workspace.scriptCommand], {
    cwd: workspace.workspaceDir,
    stdio: "inherit"
  });

  if (result.status !== 0) {
    failureCount += 1;
  }
}

if (failureCount > 0) {
  console.error(`\n${failureCount} workspace task(s) failed.`);
  process.exit(1);
}

console.log(`\nCompleted "${taskName}" across ${runnableWorkspaces.length} workspace(s).`);

