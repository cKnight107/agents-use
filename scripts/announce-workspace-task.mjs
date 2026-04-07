const [, , workspaceName, taskName, ...messageParts] = process.argv;

if (!workspaceName || !taskName) {
  console.error("Usage: node scripts/announce-workspace-task.mjs <workspace> <task> [message]");
  process.exit(1);
}

const message = messageParts.join(" ") || "placeholder task";

console.log(`[${workspaceName}] ${taskName}: ${message}`);

