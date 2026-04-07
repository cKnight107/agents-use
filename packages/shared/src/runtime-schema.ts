const predictableSchemaWrapperKeys = new Set([
  "input",
  "inputSchema",
  "json",
  "schema"
]);

const structuralSchemaKeys = new Set([
  "$ref",
  "additionalProperties",
  "allOf",
  "anyOf",
  "enum",
  "items",
  "oneOf",
  "properties",
  "required",
  "type"
]);

export function toRuntimeSchemaRecord(
  schema: string | Record<string, unknown> | null | undefined
): Record<string, unknown> {
  if (schema === undefined || schema === null) {
    return {};
  }

  if (typeof schema === "string") {
    try {
      const parsed = JSON.parse(schema) as unknown;

      return normalizeRuntimeSchemaRecord(isPlainRecord(parsed) ? parsed : {});
    } catch {
      return {};
    }
  }

  return normalizeRuntimeSchemaRecord(isPlainRecord(schema) ? schema : {});
}

export function normalizeRuntimeSchemaRecord(
  schema: Record<string, unknown>
): Record<string, unknown> {
  let current = schema;

  while (canUnwrapSchemaWrapper(current)) {
    current = current[Object.keys(current)[0]!] as Record<string, unknown>;
  }

  return normalizeRuntimeSchemaNode(current);
}

export function mergeRuntimeSchemaWithOverlay(
  runtimeInputSchema: Record<string, unknown>,
  overlaySchema: Record<string, unknown> | undefined
): Record<string, unknown> {
  const normalizedRuntime = normalizeRuntimeSchemaRecord(runtimeInputSchema);
  const normalizedOverlay = isPlainRecord(overlaySchema)
    ? normalizeRuntimeSchemaRecord(overlaySchema)
    : {};

  if (Object.keys(normalizedRuntime).length === 0) {
    return normalizedOverlay;
  }

  if (Object.keys(normalizedOverlay).length === 0) {
    return normalizedRuntime;
  }

  if (
    normalizedRuntime.type === "object" &&
    isPlainRecord(normalizedRuntime.properties) &&
    normalizedOverlay.type === "object" &&
    isPlainRecord(normalizedOverlay.properties)
  ) {
    const runtimeProperties = normalizedRuntime.properties;
    const overlayProperties = normalizedOverlay.properties;

    return {
      ...normalizedRuntime,
      ...pickOverlayMetadata(normalizedOverlay),
      properties: Object.fromEntries(
        Object.entries(runtimeProperties).map(([key, runtimeProperty]) => [
          key,
          mergeRuntimeSchemaWithOverlay(
            isPlainRecord(runtimeProperty) ? runtimeProperty : {},
            isPlainRecord(overlayProperties[key]) ? overlayProperties[key] : undefined
          )
        ])
      ),
      required: mergeRequiredFieldNames(normalizedRuntime, normalizedOverlay)
    };
  }

  if (
    normalizedRuntime.type === "array" &&
    isPlainRecord(normalizedRuntime.items) &&
    normalizedOverlay.type === "array" &&
    isPlainRecord(normalizedOverlay.items)
  ) {
    return {
      ...normalizedRuntime,
      ...pickOverlayMetadata(normalizedOverlay),
      items: mergeRuntimeSchemaWithOverlay(
        normalizedRuntime.items,
        normalizedOverlay.items
      )
    };
  }

  return {
    ...normalizedRuntime,
    ...pickOverlayMetadata(normalizedOverlay)
  };
}

function normalizeRuntimeSchemaNode(
  schema: Record<string, unknown>
): Record<string, unknown> {
  const normalized: Record<string, unknown> = {
    ...schema
  };

  if (isPlainRecord(normalized.properties)) {
    normalized.properties = Object.fromEntries(
      Object.entries(normalized.properties).map(([key, value]) => [
        key,
        isPlainRecord(value) ? normalizeRuntimeSchemaRecord(value) : value
      ])
    );
  }

  if (isPlainRecord(normalized.items)) {
    normalized.items = normalizeRuntimeSchemaRecord(normalized.items);
  }

  for (const keyword of ["allOf", "anyOf", "oneOf"] as const) {
    if (!Array.isArray(normalized[keyword])) {
      continue;
    }

    normalized[keyword] = normalized[keyword].map((branch) =>
      isPlainRecord(branch) ? normalizeRuntimeSchemaRecord(branch) : branch
    );
  }

  return normalized;
}

function canUnwrapSchemaWrapper(schema: Record<string, unknown>) {
  if (looksLikeJsonSchema(schema)) {
    return false;
  }

  const keys = Object.keys(schema);

  if (keys.length !== 1) {
    return false;
  }

  const wrapperKey = keys[0]!;
  const wrappedValue = schema[wrapperKey];

  return (
    predictableSchemaWrapperKeys.has(wrapperKey) &&
    isPlainRecord(wrappedValue) &&
    looksLikeJsonSchema(wrappedValue)
  );
}

function looksLikeJsonSchema(schema: Record<string, unknown>) {
  return (
    typeof schema.type === "string" ||
    typeof schema.$schema === "string" ||
    isPlainRecord(schema.properties) ||
    isPlainRecord(schema.items) ||
    Array.isArray(schema.enum) ||
    Array.isArray(schema.oneOf) ||
    Array.isArray(schema.anyOf) ||
    Array.isArray(schema.allOf) ||
    Array.isArray(schema.required)
  );
}

function mergeRequiredFieldNames(
  runtimeInputSchema: Record<string, unknown>,
  overlaySchema: Record<string, unknown>
) {
  const runtimeRequired = Array.isArray(runtimeInputSchema.required)
    ? runtimeInputSchema.required.filter((item): item is string => typeof item === "string")
    : [];
  const overlayRequired = Array.isArray(overlaySchema.required)
    ? overlaySchema.required.filter((item): item is string => typeof item === "string")
    : [];

  return Array.from(new Set([...runtimeRequired, ...overlayRequired]));
}

function pickOverlayMetadata(schema: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(schema).filter(([key]) => !structuralSchemaKeys.has(key))
  );
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
