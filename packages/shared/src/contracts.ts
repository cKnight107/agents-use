import { z } from "zod";

export const agentEntryStatusValues = ["draft", "active", "inactive"] as const;
export const agentTargetTypeValues = ["agent", "workflow"] as const;
export const agentDetailModeValues = ["form", "chat", "hybrid"] as const;
export const aiGatewayErrorCodeValues = [
  "RUNTIME_UNAUTHORIZED",
  "RUNTIME_TARGET_NOT_FOUND",
  "RUNTIME_BAD_RESPONSE",
  "RUNTIME_TIMEOUT",
  "RUNTIME_STREAM_ABORTED",
  "RUNTIME_UNKNOWN_ERROR"
] as const;
export const runStatusValues = [
  "pending",
  "running",
  "waiting_input",
  "completed",
  "failed",
  "cancelled"
] as const;
export const artifactKindValues = [
  "markdown",
  "steps",
  "table",
  "code",
  "form",
  "file-list",
  "task-result"
] as const;

const plainObjectSchema = z.object({}).catchall(z.unknown());
const isoDateTimeStringSchema = z.string().datetime({ offset: true });
export type JsonValue =
  | null
  | boolean
  | number
  | string
  | JsonValue[]
  | { [key: string]: JsonValue };
const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(jsonValueSchema)
  ])
);
const runtimeSchemaDocumentSchema = z.union([plainObjectSchema, z.string(), z.null()]);

export const agentEntryStatusSchema = z.enum(agentEntryStatusValues);
export const agentTargetTypeSchema = z.enum(agentTargetTypeValues);
export const agentDetailModeSchema = z.enum(agentDetailModeValues);
export const aiGatewayErrorCodeSchema = z.enum(aiGatewayErrorCodeValues);
export const runStatusSchema = z.enum(runStatusValues);
export const artifactKindSchema = z.enum(artifactKindValues);
export const agentDetailConfigSchema = z.object({
  mode: agentDetailModeSchema,
  summary: z.string().min(1).optional(),
  submitLabel: z.string().min(1).optional(),
  formSchema: plainObjectSchema.optional(),
  initialInput: plainObjectSchema.optional(),
  composerPlaceholder: z.string().min(1).optional(),
  welcomeMessage: z.string().min(1).optional(),
  suggestedPrompts: z.array(z.string().min(1)).optional(),
  highlights: z.array(z.string().min(1)).optional()
});
export const mastraTargetSchema = z.object({
  targetType: agentTargetTypeSchema,
  targetId: z.string().min(1)
});
export const aiGatewayErrorSchema = z.object({
  code: aiGatewayErrorCodeSchema,
  message: z.string().min(1),
  retryable: z.boolean()
});
export const mastraConnectivityCheckSchema = z.object({
  checkedAt: isoDateTimeStringSchema,
  runtime: z.object({
    baseUrl: z.string().url(),
    reachable: z.literal(true),
    statusCode: z.number().int().min(200).max(299)
  }),
  auth: z.object({
    mode: z.enum(["user-header", "user-header+runtime-token", "runtime-token"]),
    forwardedUserId: z.string().min(1),
    forwardedRole: z.enum(["user", "admin"]).optional(),
    verified: z.literal(true)
  }),
  target: z.object({
    targetType: agentTargetTypeSchema,
    targetId: z.string().min(1),
    path: z.string().min(1),
    reachable: z.literal(true),
    statusCode: z.number().int().min(200).max(299)
  })
});

export const agentEntrySchema = z.object({
  id: z.string().min(1),
  key: z.string().min(1),
  name: z.string().min(1),
  description: z.string().min(1),
  category: z.string().min(1),
  status: agentEntryStatusSchema,
  targetType: agentTargetTypeSchema,
  targetId: z.string().min(1),
  inputSchema: plainObjectSchema,
  artifactSchema: plainObjectSchema,
  detailConfig: agentDetailConfigSchema,
  sortOrder: z.number().int()
});

export const agentEntryListItemSchema = agentEntrySchema.pick({
  id: true,
  key: true,
  name: true,
  description: true,
  category: true,
  status: true,
  sortOrder: true
}).extend({
  status: z.literal("active")
});

export const runSchema = z.object({
  id: z.string().min(1),
  agentEntryId: z.string().min(1),
  userId: z.string().min(1),
  status: runStatusSchema,
  summary: z.string().nullable(),
  resultText: z.string().nullable(),
  mastraThreadId: z.string().nullable(),
  mastraRunId: z.string().nullable(),
  startedAt: isoDateTimeStringSchema,
  completedAt: isoDateTimeStringSchema.nullable(),
  errorCode: z.string().nullable()
});

export const artifactSchema = z.object({
  id: z.string().min(1),
  runId: z.string().min(1),
  kind: artifactKindSchema,
  title: z.string().min(1),
  payload: plainObjectSchema,
  order: z.number().int().nonnegative()
});

// 外部系统输入允许携带未知 kind，供前后端走兜底渲染或兼容路径。
export const artifactInputSchema = artifactSchema.extend({
  kind: z.string().min(1)
});

export const runtimeWorkflowStepSchema = z.object({
  id: z.string().min(1),
  description: z.string().min(1).optional(),
  inputSchema: runtimeSchemaDocumentSchema.optional(),
  outputSchema: runtimeSchemaDocumentSchema.optional(),
  resumeSchema: runtimeSchemaDocumentSchema.optional(),
  suspendSchema: runtimeSchemaDocumentSchema.optional(),
  component: z.string().min(1).optional(),
  isWorkflow: z.boolean().optional()
});
export const runtimeWorkflowStepGraphNodeSchema = z.object({
  type: z.string().min(1)
});
export const runtimeWorkflowDetailSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().min(1).optional(),
  inputSchema: runtimeSchemaDocumentSchema.optional(),
  outputSchema: runtimeSchemaDocumentSchema.optional(),
  stateSchema: runtimeSchemaDocumentSchema.optional(),
  stepGraph: z.array(runtimeWorkflowStepGraphNodeSchema),
  steps: z.record(runtimeWorkflowStepSchema),
  allSteps: z.record(z.unknown()),
  isProcessorWorkflow: z.boolean().optional()
});
export const runtimeTargetCandidateSchema = z.object({
  targetType: z.literal("workflow"),
  targetId: z.string().min(1),
  runtimeName: z.string().min(1).optional(),
  runtimeDescription: z.string().min(1).optional(),
  inputSchema: runtimeSchemaDocumentSchema.optional(),
  outputSchema: runtimeSchemaDocumentSchema.optional(),
  stepGraph: z.array(runtimeWorkflowStepGraphNodeSchema),
  suspendable: z.boolean(),
  resumable: z.boolean(),
  source: z.literal("mastra")
});
export const runCreateRequestSchema = z.object({
  agentEntryId: z.string().min(1),
  input: jsonValueSchema
});
export const runCreateResultSchema = z.object({
  runId: z.string().min(1),
  status: runStatusSchema,
  redirectPath: z.string().min(1).optional()
});
export const runWorkspacePayloadSchema = z.object({
  run: runSchema,
  agentEntry: agentEntrySchema,
  artifacts: z.array(artifactInputSchema)
});

export const runtimeChatSessionSchema = z.object({
  authMode: z.literal("jwt"),
  accessToken: z.string().min(1),
  expiresAt: isoDateTimeStringSchema,
  resourceId: z.string().min(1),
  runtimeBaseUrl: z.string().url(),
  apiBasePath: z.string(),
  agentId: z.string().min(1),
  streamPath: z.string().min(1),
  generatePath: z.string().min(1),
  createThreadPath: z.string().min(1)
});
export const normalizedRunEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("status"),
    status: runStatusSchema,
    message: z.string().min(1).optional()
  }),
  z.object({
    type: z.literal("message"),
    role: z.enum(["assistant", "system"]),
    text: z.string(),
    delta: z.string().optional()
  }),
  z.object({
    type: z.literal("artifact"),
    kind: z.string().min(1),
    title: z.string().min(1),
    payload: plainObjectSchema
  }),
  z.object({
    type: z.literal("error"),
    code: z.string().min(1),
    message: z.string().min(1)
  }),
  z.object({
    type: z.literal("done")
  })
]);

export const apiErrorSchema = z.object({
  errorCode: z.string().min(1),
  details: plainObjectSchema.optional()
});

export const apiErrorResponseSchema = z.object({
  code: z.number().int().refine((value) => value !== 0),
  data: plainObjectSchema.nullable(),
  msg: z.string().min(1)
});

export type AgentEntryStatus = z.infer<typeof agentEntryStatusSchema>;
export type AgentTargetType = z.infer<typeof agentTargetTypeSchema>;
export type AgentDetailMode = z.infer<typeof agentDetailModeSchema>;
export type AiGatewayErrorCode = z.infer<typeof aiGatewayErrorCodeSchema>;
export type RunStatus = z.infer<typeof runStatusSchema>;
export type ArtifactKind = z.infer<typeof artifactKindSchema>;

export type MastraTarget = z.infer<typeof mastraTargetSchema>;
export type AgentDetailConfig = z.infer<typeof agentDetailConfigSchema>;
export type AiGatewayError = z.infer<typeof aiGatewayErrorSchema>;
export type MastraConnectivityCheck = z.infer<
  typeof mastraConnectivityCheckSchema
>;
export type AgentEntry = z.infer<typeof agentEntrySchema>;
export type AgentEntryListItem = z.infer<typeof agentEntryListItemSchema>;
export type Run = z.infer<typeof runSchema>;
export type Artifact = z.infer<typeof artifactSchema>;
export type ArtifactInput = z.infer<typeof artifactInputSchema>;
export type RuntimeWorkflowStep = z.infer<typeof runtimeWorkflowStepSchema>;
export type RuntimeWorkflowStepGraphNode = z.infer<
  typeof runtimeWorkflowStepGraphNodeSchema
>;
export type RuntimeWorkflowDetail = z.infer<typeof runtimeWorkflowDetailSchema>;
export type RuntimeTargetCandidate = z.infer<typeof runtimeTargetCandidateSchema>;
export type RunCreateRequest = z.infer<typeof runCreateRequestSchema>;
export type RunCreateResult = z.infer<typeof runCreateResultSchema>;
export type RunWorkspacePayload = z.infer<typeof runWorkspacePayloadSchema>;
export type RuntimeChatSession = z.infer<typeof runtimeChatSessionSchema>;
export type NormalizedRunEvent = z.infer<typeof normalizedRunEventSchema>;
export type ApiError = z.infer<typeof apiErrorSchema>;

export type ApiSuccessResponse<T> = {
  code: 0;
  data: T;
  msg: string;
};

export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>;

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export const constants = {
  agentEntryStatusValues,
  agentTargetTypeValues,
  agentDetailModeValues,
  aiGatewayErrorCodeValues,
  runStatusValues,
  artifactKindValues
} as const;

export const schemas = {
  plainObjectSchema,
  isoDateTimeStringSchema,
  jsonValueSchema,
  runtimeSchemaDocumentSchema,
  agentEntryStatusSchema,
  agentTargetTypeSchema,
  agentDetailModeSchema,
  aiGatewayErrorCodeSchema,
  runStatusSchema,
  artifactKindSchema,
  agentDetailConfigSchema,
  mastraTargetSchema,
  aiGatewayErrorSchema,
  mastraConnectivityCheckSchema,
  agentEntrySchema,
  agentEntryListItemSchema,
  runSchema,
  artifactSchema,
  artifactInputSchema,
  runtimeWorkflowStepSchema,
  runtimeWorkflowStepGraphNodeSchema,
  runtimeWorkflowDetailSchema,
  runtimeTargetCandidateSchema,
  runCreateRequestSchema,
  runCreateResultSchema,
  runWorkspacePayloadSchema,
  runtimeChatSessionSchema,
  normalizedRunEventSchema,
  apiErrorSchema,
  apiErrorResponseSchema
} as const;

const artifactKindValueSet = new Set<string>(artifactKindValues);

export function createApiSuccessResponseSchema<TSchema extends z.ZodTypeAny>(
  dataSchema: TSchema
) {
  return z.object({
    code: z.literal(0),
    data: dataSchema,
    msg: z.string().min(1)
  });
}

export function createApiResponseSchema<TSchema extends z.ZodTypeAny>(
  dataSchema: TSchema
) {
  return z.union([
    createApiSuccessResponseSchema(dataSchema),
    apiErrorResponseSchema
  ]);
}

export const agentEntryListResponseSchema = createApiResponseSchema(
  z.array(agentEntryListItemSchema)
);
export const agentEntryDetailResponseSchema = createApiResponseSchema(agentEntrySchema);
export const adminAgentEntryListResponseSchema = createApiResponseSchema(
  z.array(agentEntrySchema)
);
export const runtimeChatSessionResponseSchema = createApiResponseSchema(
  runtimeChatSessionSchema
);
export const runtimeWorkflowCatalogResponseSchema = createApiResponseSchema(
  z.array(runtimeTargetCandidateSchema)
);
export const runtimeWorkflowDetailResponseSchema = createApiResponseSchema(
  runtimeWorkflowDetailSchema
);
export const runCreateResponseSchema = createApiResponseSchema(runCreateResultSchema);
export const runWorkspaceResponseSchema = createApiResponseSchema(
  runWorkspacePayloadSchema
);

export function createSuccessResponse<T>(data: T, msg = "ok"): ApiResponse<T> {
  return {
    code: 0,
    data,
    msg
  };
}

export function createErrorResponse(
  code: number,
  message: string,
  details?: Record<string, unknown>
): ApiResponse<never>;
export function createErrorResponse(
  code: string,
  message: string,
  details?: Record<string, unknown>
): ApiResponse<never>;
export function createErrorResponse(
  code: number | string,
  message: string,
  details?: Record<string, unknown>
): ApiResponse<never> {
  if (typeof code === "number") {
    return {
      code,
      data: details ?? null,
      msg: message
    };
  }

  const error: ApiError =
    details === undefined
      ? { errorCode: code }
      : {
          errorCode: code,
          details
        };

  return {
    code: 1,
    data: error,
    msg: message
  };
}

export function isKnownArtifactKind(value: string): value is ArtifactKind {
  return artifactKindValueSet.has(value);
}
