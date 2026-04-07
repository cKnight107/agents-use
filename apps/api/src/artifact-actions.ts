import {
  createErrorResponse,
  createSuccessResponse,
  type ApiResponse,
  type ArtifactActionDefinition,
  type ArtifactActionResult,
  type RunArtifactActionRequest,
  type RunStatus,
  validateArtifactActionPayload,
  validateRunArtifactActionRequest
} from "@agents-use/shared";

export const runArtifactActionRoute = {
  method: "POST",
  path: "/api/runs/:id/actions",
  purpose: "Submit a structured action from an interactive artifact back into the run channel."
} as const;

export type ArtifactActionActor = {
  userId: string;
  role?: "user" | "admin";
};

export type ArtifactActionRunRecord = {
  id: string;
  ownerUserId: string;
  status: RunStatus;
};

export type ArtifactActionArtifactRecord = {
  id: string;
  runId: string;
  kind: string;
  title: string;
  availableActions: readonly ArtifactActionDefinition[];
};

export type ArtifactActionHandlerContext = {
  actor: ArtifactActionActor;
  run: ArtifactActionRunRecord;
  artifact: ArtifactActionArtifactRecord;
  action: ArtifactActionDefinition;
  request: RunArtifactActionRequest;
};

export type ArtifactActionHandler = (
  context: ArtifactActionHandlerContext
) => ArtifactActionResult;

export type ArtifactActionApiDependencies = {
  getRunById: (runId: string) => ArtifactActionRunRecord | undefined;
  getArtifactInRun: (
    runId: string,
    artifactId: string
  ) => ArtifactActionArtifactRecord | undefined;
  resolveHandler: (
    action: ArtifactActionDefinition,
    context: ArtifactActionHandlerContext
  ) => ArtifactActionHandler | undefined;
  canAccessRun?: (
    actor: ArtifactActionActor,
    run: ArtifactActionRunRecord
  ) => boolean;
  getCachedResult?: (key: string) => ArtifactActionResult | undefined;
  cacheResult?: (key: string, result: ArtifactActionResult) => void;
};

export type ArtifactActionApi = {
  postRunAction: (
    runId: string,
    request: RunArtifactActionRequest,
    actor: ArtifactActionActor
  ) => ApiResponse<ArtifactActionResult>;
};

export function createArtifactActionApi(
  dependencies: ArtifactActionApiDependencies
): ArtifactActionApi {
  return {
    postRunAction(runId, request, actor) {
      const requestErrors = validateRunArtifactActionRequest(request);

      if (requestErrors.length > 0) {
        return createErrorResponse(
          "INVALID_ACTION_REQUEST",
          "Artifact action request validation failed.",
          {
            errors: [...requestErrors],
            runId
          }
        );
      }

      const run = dependencies.getRunById(runId);

      if (!run) {
        return createErrorResponse("RUN_NOT_FOUND", "Run was not found.", {
          runId
        });
      }

      const canAccessRun =
        dependencies.canAccessRun?.(actor, run) ??
        (actor.role === "admin" || actor.userId === run.ownerUserId);

      if (!canAccessRun) {
        return createErrorResponse(
          "ACTION_ACCESS_DENIED",
          "Actor cannot access this run.",
          {
            actorUserId: actor.userId,
            runId
          }
        );
      }

      const artifact = dependencies.getArtifactInRun(runId, request.artifactId);

      if (!artifact) {
        return createErrorResponse(
          "ARTIFACT_NOT_IN_RUN",
          "Artifact is not attached to the requested run.",
          {
            artifactId: request.artifactId,
            runId
          }
        );
      }

      const actionDefinition = artifact.availableActions.find(
        (item) => item.action === request.action
      );

      if (!actionDefinition) {
        return createErrorResponse(
          "ACTION_NOT_ALLOWED",
          "Artifact action is not registered for this artifact.",
          {
            action: request.action,
            artifactId: request.artifactId,
            runId
          }
        );
      }

      const payloadErrors = validateArtifactActionPayload(
        actionDefinition,
        request.payload
      );

      if (payloadErrors.length > 0) {
        return createErrorResponse(
          "INVALID_ACTION_PAYLOAD",
          "Artifact action payload validation failed.",
          {
            action: request.action,
            artifactId: request.artifactId,
            errors: [...payloadErrors],
            runId
          }
        );
      }

      const handlerContext: ArtifactActionHandlerContext = {
        actor,
        run,
        artifact,
        action: actionDefinition,
        request
      };

      const idempotencyCacheKey = buildIdempotencyCacheKey(runId, request);

      if (idempotencyCacheKey !== undefined) {
        const cachedResult = dependencies.getCachedResult?.(idempotencyCacheKey);

        if (cachedResult) {
          return createSuccessResponse(cachedResult);
        }
      }

      const handler = dependencies.resolveHandler(actionDefinition, handlerContext);

      if (!handler) {
        return createErrorResponse(
          "ACTION_HANDLER_NOT_FOUND",
          "No runtime handler is registered for the artifact action.",
          {
            action: request.action,
            artifactId: request.artifactId,
            runId
          }
        );
      }

      try {
        const result = handler(handlerContext);

        if (idempotencyCacheKey !== undefined) {
          dependencies.cacheResult?.(idempotencyCacheKey, result);
        }

        return createSuccessResponse(result);
      } catch (error) {
        return createErrorResponse(
          "ACTION_EXECUTION_FAILED",
          "Artifact action handler threw an error.",
          {
            action: request.action,
            artifactId: request.artifactId,
            runId,
            cause: error instanceof Error ? error.message : String(error)
          }
        );
      }
    }
  };
}

export type InMemoryArtifactActionApiOptions = {
  runs: readonly ArtifactActionRunRecord[];
  artifacts: readonly ArtifactActionArtifactRecord[];
  handlers: Readonly<Record<string, ArtifactActionHandler>>;
  canAccessRun?: (
    actor: ArtifactActionActor,
    run: ArtifactActionRunRecord
  ) => boolean;
};

export function createInMemoryArtifactActionApi(
  options: InMemoryArtifactActionApiOptions
): ArtifactActionApi {
  const runMap = new Map(options.runs.map((run) => [run.id, run]));
  const artifactMap = new Map(
    options.artifacts.map((artifact) => [
      `${artifact.runId}:${artifact.id}`,
      artifact
    ])
  );
  const idempotencyResultMap = new Map<string, ArtifactActionResult>();

  const dependencies: ArtifactActionApiDependencies = {
    getRunById(runId) {
      return runMap.get(runId);
    },
    getArtifactInRun(runId, artifactId) {
      return artifactMap.get(`${runId}:${artifactId}`);
    },
    resolveHandler(action, context) {
      return (
        options.handlers[`${context.artifact.kind}:${action.action}`] ??
        options.handlers[action.action]
      );
    },
    getCachedResult(key) {
      return idempotencyResultMap.get(key);
    },
    cacheResult(key, result) {
      idempotencyResultMap.set(key, result);
    }
  };

  if (options.canAccessRun !== undefined) {
    dependencies.canAccessRun = options.canAccessRun;
  }

  return createArtifactActionApi(dependencies);
}

function buildIdempotencyCacheKey(
  runId: string,
  request: RunArtifactActionRequest
): string | undefined {
  if (request.idempotencyKey === undefined) {
    return undefined;
  }

  return `${runId}:${request.artifactId}:${request.action}:${request.idempotencyKey}`;
}
