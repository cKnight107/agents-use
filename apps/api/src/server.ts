import { createApiApp } from "./app";

const defaultPort = 3001;

export async function startApiServer(input: {
  host?: string;
  port?: number;
} = {}) {
  const app = createApiApp();
  const host = input.host ?? process.env.API_HOST ?? "127.0.0.1";
  const port = input.port ?? readPortFromEnv(process.env.PORT) ?? defaultPort;

  await app.listen({
    host,
    port
  });

  return {
    app,
    host,
    port
  };
}

function readPortFromEnv(value: string | undefined): number | undefined {
  if (!value) {
    return undefined;
  }

  const port = Number.parseInt(value, 10);

  return Number.isNaN(port) ? undefined : port;
}

if (import.meta.url === new URL(process.argv[1] ?? "", "file:").href) {
  startApiServer()
    .then(({ host, port }) => {
      console.log(`[api] listening on http://${host}:${port}`);
    })
    .catch((error) => {
      console.error("[api] failed to start", error);
      process.exitCode = 1;
    });
}
