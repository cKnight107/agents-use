import {
  createErrorResponse,
  createSuccessResponse,
  type ApiResponse,
  type RunStatus
} from "./contracts";

export const artifactActionProtocolVersion = "2026-04-01" as const;

export type ArtifactActionProtocolVersion = typeof artifactActionProtocolVersion;

export type ApiErrorCode =
  | "INVALID_ACTION_REQUEST"
  | "INVALID_ACTION_PAYLOAD"
  | "RUN_NOT_FOUND"
  | "ARTIFACT_NOT_IN_RUN"
  | "ACTION_NOT_ALLOWED"
  | "ACTION_ACCESS_DENIED"
  | "ACTION_HANDLER_NOT_FOUND"
  | "ACTION_EXECUTION_FAILED";

export type ArtifactActionRequest = {
  artifactId: string;
  action: string;
  payload: Record<string, unknown>;
};

export type ArtifactActionOrigin = {
  channel: "artifact";
  source: string;
  submittedAt: string;
  userId: string;
};

export type RunArtifactActionRequest = ArtifactActionRequest & {
  protocolVersion: ArtifactActionProtocolVersion;
  origin: ArtifactActionOrigin;
  idempotencyKey?: string;
};

type BaseArtifactActionField = {
  name: string;
  label?: string;
  description?: string;
  required?: boolean;
};

export type ArtifactActionStringField = BaseArtifactActionField & {
  type: "string";
  minLength?: number;
  maxLength?: number;
  pattern?: string;
};

export type ArtifactActionNumberField = BaseArtifactActionField & {
  type: "number";
  min?: number;
  max?: number;
  integer?: boolean;
};

export type ArtifactActionBooleanField = BaseArtifactActionField & {
  type: "boolean";
};

export type ArtifactActionEnumField = BaseArtifactActionField & {
  type: "enum";
  options: readonly string[];
};

export type ArtifactActionField =
  | ArtifactActionStringField
  | ArtifactActionNumberField
  | ArtifactActionBooleanField
  | ArtifactActionEnumField;

export type ArtifactActionSchema = {
  fields: readonly ArtifactActionField[];
  allowUnknownFields?: boolean;
};

export type ArtifactActionDefinition = {
  action: string;
  version: number;
  title: string;
  description?: string;
  schema: ArtifactActionSchema;
};

export type ArtifactResultArtifact = {
  id: string;
  kind: string;
  title: string;
  payload: Record<string, unknown>;
};

export type ArtifactActionUpdate =
  | {
      type: "run-status";
      status: RunStatus;
      reason?: string;
    }
  | {
      type: "message";
      level: "info" | "success" | "warning" | "error";
      text: string;
    }
  | {
      type: "artifact";
      artifact: ArtifactResultArtifact;
    };

export type ArtifactActionResult = {
  protocolVersion: ArtifactActionProtocolVersion;
  runId: string;
  artifactId: string;
  action: string;
  status: "accepted" | "completed" | "rejected";
  message: string;
  updates: readonly ArtifactActionUpdate[];
  echoedPayload?: Record<string, unknown>;
};

export type ArtifactActionApiErrorCode = ApiErrorCode;

export function createArtifactActionResult(input: {
  runId: string;
  artifactId: string;
  action: string;
  status: ArtifactActionResult["status"];
  message: string;
  updates?: readonly ArtifactActionUpdate[];
  echoedPayload?: Record<string, unknown>;
}): ArtifactActionResult {
  const result: ArtifactActionResult = {
    protocolVersion: artifactActionProtocolVersion,
    runId: input.runId,
    artifactId: input.artifactId,
    action: input.action,
    status: input.status,
    message: input.message,
    updates: input.updates ?? []
  };

  if (input.echoedPayload !== undefined) {
    result.echoedPayload = input.echoedPayload;
  }

  return result;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validateRunArtifactActionRequest(
  request: unknown
): readonly string[] {
  if (!isRecord(request)) {
    return ["request must be an object"];
  }

  const errors: string[] = [];

  if (request.protocolVersion !== artifactActionProtocolVersion) {
    errors.push(
      `protocolVersion must equal ${artifactActionProtocolVersion}`
    );
  }

  if (typeof request.artifactId !== "string" || request.artifactId.trim() === "") {
    errors.push("artifactId must be a non-empty string");
  }

  if (typeof request.action !== "string" || request.action.trim() === "") {
    errors.push("action must be a non-empty string");
  }

  if (!isRecord(request.payload)) {
    errors.push("payload must be an object");
  }

  if (!isRecord(request.origin)) {
    errors.push("origin must be an object");
  } else {
    if (request.origin.channel !== "artifact") {
      errors.push("origin.channel must equal artifact");
    }

    if (
      typeof request.origin.source !== "string" ||
      request.origin.source.trim() === ""
    ) {
      errors.push("origin.source must be a non-empty string");
    }

    if (
      typeof request.origin.userId !== "string" ||
      request.origin.userId.trim() === ""
    ) {
      errors.push("origin.userId must be a non-empty string");
    }

    if (
      typeof request.origin.submittedAt !== "string" ||
      Number.isNaN(Date.parse(request.origin.submittedAt))
    ) {
      errors.push("origin.submittedAt must be a valid ISO timestamp");
    }
  }

  if (
    "idempotencyKey" in request &&
    request.idempotencyKey !== undefined &&
    (typeof request.idempotencyKey !== "string" ||
      request.idempotencyKey.trim() === "")
  ) {
    errors.push("idempotencyKey must be a non-empty string when provided");
  }

  return errors;
}

export function validateArtifactActionPayload(
  definition: ArtifactActionDefinition,
  payload: Record<string, unknown>
): readonly string[] {
  const errors: string[] = [];
  const knownFields = new Set(definition.schema.fields.map((field) => field.name));

  for (const field of definition.schema.fields) {
    const value = payload[field.name];

    if (value === undefined) {
      if (field.required) {
        errors.push(`${field.name} is required`);
      }

      continue;
    }

    switch (field.type) {
      case "string": {
        if (typeof value !== "string") {
          errors.push(`${field.name} must be a string`);
          break;
        }

        if (field.minLength !== undefined && value.length < field.minLength) {
          errors.push(`${field.name} must be at least ${field.minLength} chars`);
        }

        if (field.maxLength !== undefined && value.length > field.maxLength) {
          errors.push(`${field.name} must be at most ${field.maxLength} chars`);
        }

        if (field.pattern !== undefined && !new RegExp(field.pattern).test(value)) {
          errors.push(`${field.name} does not match required pattern`);
        }

        break;
      }

      case "number": {
        if (typeof value !== "number" || Number.isNaN(value)) {
          errors.push(`${field.name} must be a number`);
          break;
        }

        if (field.integer && !Number.isInteger(value)) {
          errors.push(`${field.name} must be an integer`);
        }

        if (field.min !== undefined && value < field.min) {
          errors.push(`${field.name} must be >= ${field.min}`);
        }

        if (field.max !== undefined && value > field.max) {
          errors.push(`${field.name} must be <= ${field.max}`);
        }

        break;
      }

      case "boolean": {
        if (typeof value !== "boolean") {
          errors.push(`${field.name} must be a boolean`);
        }

        break;
      }

      case "enum": {
        if (typeof value !== "string") {
          errors.push(`${field.name} must be a string enum value`);
          break;
        }

        if (!field.options.includes(value)) {
          errors.push(
            `${field.name} must be one of: ${field.options.join(", ")}`
          );
        }

        break;
      }
    }
  }

  if (!definition.schema.allowUnknownFields) {
    for (const key of Object.keys(payload)) {
      if (!knownFields.has(key)) {
        errors.push(`${key} is not allowed in payload`);
      }
    }
  }

  return errors;
}
