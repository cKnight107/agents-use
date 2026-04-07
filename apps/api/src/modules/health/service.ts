export type HealthSnapshot = {
  service: string;
  startedAt: string;
  status: "ok";
  timestamp: string;
  uptimeMs: number;
  version: string;
};

export type HealthService = {
  getSnapshot: () => HealthSnapshot;
};

export function createHealthService(input: {
  service: string;
  startedAt?: Date;
  version?: string;
}): HealthService {
  const startedAt = input.startedAt ?? new Date();
  const version = input.version ?? "0.1.0";

  return {
    getSnapshot() {
      const now = new Date();

      return {
        service: input.service,
        startedAt: startedAt.toISOString(),
        status: "ok",
        timestamp: now.toISOString(),
        uptimeMs: Math.max(0, now.getTime() - startedAt.getTime()),
        version
      };
    }
  };
}
