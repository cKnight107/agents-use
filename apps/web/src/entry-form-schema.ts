import {
  type AgentEntry,
  type JsonValue,
  mergeRuntimeSchemaWithOverlay
} from "@agents-use/shared";

export type EntryFormFieldNode =
  | {
      children: EntryFormFieldNode[];
      description: string | undefined;
      kind: "group";
      label: string;
      name: string;
      required: boolean;
    }
  | {
      defaultValue: boolean | undefined;
      description: string | undefined;
      format: string | undefined;
      inputName: string;
      kind: "checkbox";
      label: string;
      name: string;
      required: boolean;
    }
  | {
      defaultValue: number | undefined;
      description: string | undefined;
      format: string | undefined;
      inputName: string;
      kind: "number";
      label: string;
      name: string;
      placeholder: string | undefined;
      required: boolean;
    }
  | {
      defaultValue: string | undefined;
      description: string | undefined;
      format: string | undefined;
      inputName: string;
      kind: "select";
      label: string;
      name: string;
      options: string[];
      required: boolean;
    }
  | {
      defaultValue: string[] | undefined;
      description: string | undefined;
      format: string | undefined;
      inputName: string;
      kind: "tags";
      label: string;
      name: string;
      placeholder: string | undefined;
      required: boolean;
    }
  | {
      defaultValue: string | undefined;
      description: string | undefined;
      format: string | undefined;
      inputName: string;
      kind: "text" | "textarea";
      label: string;
      name: string;
      placeholder: string | undefined;
      required: boolean;
    }
  | {
      defaultValue: string;
      description: string;
      inputName: string;
      kind: "json";
      label: string;
      name: string;
      required: boolean;
      rootType: string;
    };

export type EntryFormModel =
  | {
      fields: EntryFormFieldNode[];
      mode: "fields";
    }
  | {
      defaultValue: string;
      description: string;
      mode: "json";
      rootType: string;
    }
  | {
      mode: "none";
    };

export function getEntryFormModel(entry: AgentEntry): EntryFormModel {
  const schema = resolveSchema(entry);

  if (Object.keys(schema).length === 0) {
    return {
      mode: "none"
    };
  }

  if (schema.type === "object" && isPlainRecord(schema.properties)) {
    const initialInput = isPlainRecord(entry.detailConfig.initialInput)
      ? entry.detailConfig.initialInput
      : {};
    const fields = Object.entries(schema.properties)
      .map(([name, propertySchema]) =>
        buildSchemaNode({
          initialValue: initialInput[name],
          name,
          path: [name],
          required: isRequiredField(schema.required, name),
          schema: propertySchema
        })
      )
      .filter((field): field is EntryFormFieldNode => field !== null);

    return {
      mode: "fields",
      fields
    };
  }

  return {
    mode: "json",
    rootType: typeof schema.type === "string" ? schema.type : "json",
    description: describeRootJsonSchema(schema),
    defaultValue: serializeJsonFallbackValue(
      entry.detailConfig.initialInput,
      schema
    )
  };
}

export function getEntryFieldCount(entry: AgentEntry) {
  const model = getEntryFormModel(entry);

  return model.mode === "fields"
    ? model.fields.reduce((total, field) => total + countFieldNode(field), 0)
    : model.mode === "json"
      ? 1
      : 0;
}

export function collectFormInput(
  model: EntryFormModel,
  formData: FormData
): JsonValue {
  if (model.mode === "json") {
    const value = parseJsonInput({
      inputName: "rootJson",
      label: "结构化输入 JSON",
      required: true,
      formData
    });

    if (value === undefined) {
      throw new Error("结构化输入 JSON 为必填项。");
    }

    return value;
  }

  if (model.mode === "fields") {
    return Object.fromEntries(
      model.fields.flatMap((field) => {
        const value = collectFieldValue(field, formData);

        return value === undefined ? [] : [[field.name, value] as const];
      })
    ) as JsonValue;
  }

  throw new Error("当前条目没有可提交的结构化输入。");
}

function resolveSchema(entry: AgentEntry) {
  return mergeRuntimeSchemaWithOverlay(
    entry.inputSchema,
    entry.detailConfig.formSchema
  );
}

function buildSchemaNode(input: {
  initialValue: unknown;
  name: string;
  path: string[];
  required: boolean;
  schema: unknown;
}): EntryFormFieldNode | null {
  if (!isPlainRecord(input.schema)) {
    return buildJsonFallbackNode(input, "该节点缺少可建模的 schema 描述，请直接填写 JSON。");
  }

  const schema = input.schema;
  const label =
    typeof schema.title === "string" && schema.title.trim().length > 0
      ? schema.title
      : humanizeFieldName(input.name);
  const description = readSchemaDescription(schema);
  const format = typeof schema.format === "string" ? schema.format : undefined;
  const inputName = buildInputName(input.path);
  const enumOptions = getStringEnumOptions(schema);

  if (Array.isArray(schema.oneOf) || Array.isArray(schema.anyOf) || Array.isArray(schema.allOf)) {
    return buildJsonFallbackNode(
      input,
      "该节点包含分支 schema，当前改用局部 JSON 编辑。"
    );
  }

  if (schema.type === "object" || isPlainRecord(schema.properties)) {
    if (
      schema.additionalProperties === true ||
      isPlainRecord(schema.additionalProperties) ||
      !isPlainRecord(schema.properties) ||
      Object.keys(schema.properties).length === 0
    ) {
      return buildJsonFallbackNode(
        input,
        "该对象节点包含动态字段或未声明属性，当前改用局部 JSON 编辑。"
      );
    }

    return {
      kind: "group",
      name: input.name,
      label,
      required: input.required,
      description,
      children: Object.entries(schema.properties)
        .map(([name, propertySchema]) =>
          buildSchemaNode({
            initialValue: isPlainRecord(input.initialValue)
              ? input.initialValue[name]
              : undefined,
            name,
            path: [...input.path, name],
            required: isRequiredField(schema.required, name),
            schema: propertySchema
          })
        )
        .filter((field): field is EntryFormFieldNode => field !== null)
    };
  }

  if (schema.type === "array") {
    if (isPlainRecord(schema.items) && isStringArraySchema(schema.items)) {
      return {
        kind: "tags",
        name: input.name,
        label,
        required: input.required,
        description,
        format,
        inputName,
        placeholder:
          typeof schema.placeholder === "string"
            ? schema.placeholder
            : "使用逗号分隔多个值",
        defaultValue: Array.isArray(input.initialValue)
          ? input.initialValue.filter((item): item is string => typeof item === "string")
          : undefined
      };
    }

    return buildJsonFallbackNode(
      input,
      "当前仅支持字符串数组的结构化编辑，其余数组节点改用局部 JSON 编辑。"
    );
  }

  if (schema.type === "boolean") {
    return {
      kind: "checkbox",
      name: input.name,
      label,
      required: input.required,
      description,
      format,
      inputName,
      defaultValue:
        typeof input.initialValue === "boolean" ? input.initialValue : undefined
    };
  }

  if (schema.type === "number" || schema.type === "integer") {
    return {
      kind: "number",
      name: input.name,
      label,
      required: input.required,
      description,
      format,
      inputName,
      placeholder:
        typeof schema.placeholder === "string"
          ? schema.placeholder
          : schema.type === "integer"
            ? "请输入整数"
            : undefined,
      defaultValue:
        typeof input.initialValue === "number" ? input.initialValue : undefined
    };
  }

  if (enumOptions.length > 0) {
    return {
      kind: "select",
      name: input.name,
      label,
      required: input.required,
      description,
      format,
      inputName,
      options: enumOptions,
      defaultValue:
        typeof input.initialValue === "string" && input.initialValue.length > 0
          ? input.initialValue
          : enumOptions[0]
    };
  }

  if (schema.type === "string" || schema.type === undefined) {
    return {
      kind: prefersTextarea(input.name, schema) ? "textarea" : "text",
      name: input.name,
      label,
      required: input.required,
      description,
      format,
      inputName,
      placeholder:
        typeof schema.placeholder === "string"
          ? schema.placeholder
          : getFormatPlaceholder(format),
      defaultValue:
        typeof input.initialValue === "string" ? input.initialValue : undefined
    };
  }

  return buildJsonFallbackNode(
    input,
    `当前暂不支持 ${typeof schema.type === "string" ? schema.type : "json"} 节点的结构化建模，已回退为局部 JSON 编辑。`
  );
}

function buildJsonFallbackNode(
  input: {
    initialValue: unknown;
    name: string;
    path: string[];
    required: boolean;
    schema: Record<string, unknown> | unknown;
  },
  reason: string
): EntryFormFieldNode {
  const schema = isPlainRecord(input.schema) ? input.schema : {};

  return {
    kind: "json",
    name: input.name,
    label: humanizeFieldName(input.name),
    required: input.required,
    inputName: buildInputName(input.path),
    rootType: typeof schema.type === "string" ? schema.type : "json",
    description: [readSchemaDescription(schema), reason]
      .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      .join(" "),
    defaultValue: serializeJsonFallbackValue(input.initialValue, schema)
  };
}

function collectFieldValue(
  field: EntryFormFieldNode,
  formData: FormData
): JsonValue | undefined {
  if (field.kind === "group") {
    const value = Object.fromEntries(
      field.children.flatMap((child) => {
        const childValue = collectFieldValue(child, formData);

        return childValue === undefined ? [] : [[child.name, childValue] as const];
      })
    );

    if (Object.keys(value).length > 0 || field.required) {
      return value as JsonValue;
    }

    return undefined;
  }

  if (field.kind === "checkbox") {
    const rawValue = formData.get(field.inputName);

    if (rawValue !== null) {
      return true;
    }

    return field.required || field.defaultValue === true ? false : undefined;
  }

  if (field.kind === "number") {
    const rawValue = readStringFormValue(formData, field.inputName);

    if (rawValue === null || rawValue.trim() === "") {
      if (field.required) {
        throw new Error(`${field.label} 为必填项。`);
      }

      return undefined;
    }

    const parsed = Number(rawValue);

    if (Number.isNaN(parsed)) {
      throw new Error(`${field.label} 必须为数字。`);
    }

    return parsed;
  }

  if (field.kind === "tags") {
    const rawValue = readStringFormValue(formData, field.inputName);

    if (rawValue === null || rawValue.trim() === "") {
      if (field.required) {
        throw new Error(`${field.label} 为必填项。`);
      }

      return undefined;
    }

    return rawValue
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
  }

  if (field.kind === "json") {
    const value = parseJsonInput({
      inputName: field.inputName,
      label: field.label,
      required: field.required,
      formData
    });

    return value;
  }

  const rawValue = readStringFormValue(formData, field.inputName);

  if (rawValue === null || rawValue.trim() === "") {
    if (field.required) {
      throw new Error(`${field.label} 为必填项。`);
    }

    return undefined;
  }

  return rawValue;
}

function parseJsonInput(input: {
  formData: FormData;
  inputName: string;
  label: string;
  required: boolean;
}) {
  const rawValue = readStringFormValue(input.formData, input.inputName);

  if (rawValue === null || rawValue.trim() === "") {
    if (input.required) {
      throw new Error(`${input.label} 为必填项。`);
    }

    return undefined;
  }

  try {
    return JSON.parse(rawValue) as JsonValue;
  } catch {
    throw new Error(`${input.label} 的 JSON 解析失败，请检查输入格式。`);
  }
}

function describeRootJsonSchema(schema: Record<string, unknown>) {
  const rootType = typeof schema.type === "string" ? schema.type : "json";

  return `当前 workflow 的输入根节点为 ${rootType}，请直接提交 JSON。`;
}

function serializeJsonFallbackValue(value: unknown, schema: Record<string, unknown>) {
  if (value !== undefined) {
    return JSON.stringify(value, null, 2);
  }

  if (schema.type === "array") {
    return "[]";
  }

  if (schema.type === "string") {
    return "\"\"";
  }

  if (schema.type === "number" || schema.type === "integer") {
    return "0";
  }

  if (schema.type === "boolean") {
    return "false";
  }

  return "{}";
}

function countFieldNode(field: EntryFormFieldNode): number {
  if (field.kind === "group") {
    return field.children.reduce((total, child) => total + countFieldNode(child), 0);
  }

  return 1;
}

function isRequiredField(requiredValue: unknown, fieldName: string) {
  return Array.isArray(requiredValue) && requiredValue.includes(fieldName);
}

function getStringEnumOptions(schema: Record<string, unknown>) {
  if (!Array.isArray(schema.enum)) {
    return [];
  }

  return schema.enum.filter((item): item is string => typeof item === "string");
}

function readSchemaDescription(schema: Record<string, unknown>) {
  const description =
    typeof schema.description === "string" ? schema.description.trim() : "";
  const format = typeof schema.format === "string" ? schema.format.trim() : "";

  if (description !== "" && format !== "") {
    return `${description} 格式提示：${format}。`;
  }

  if (description !== "") {
    return description;
  }

  if (format !== "") {
    return `格式提示：${format}。`;
  }

  return undefined;
}

function getFormatPlaceholder(format: string | undefined) {
  switch (format) {
    case "date":
      return "例如：2026-04-03";
    case "date-time":
      return "例如：2026-04-03T09:30:00Z";
    case "email":
      return "例如：name@example.com";
    case "uri":
    case "url":
      return "例如：https://example.com";
    default:
      return undefined;
  }
}

function buildInputName(path: string[]) {
  return `field:${path.join(".")}`;
}

function readStringFormValue(formData: FormData, inputName: string) {
  const rawValue = formData.get(inputName);

  return typeof rawValue === "string" ? rawValue : null;
}

function isStringArraySchema(schema: Record<string, unknown>) {
  return schema.type === "string" || getStringEnumOptions(schema).length > 0;
}

function prefersTextarea(name: string, schema: Record<string, unknown>) {
  if (schema["x-ui"] === "textarea") {
    return true;
  }

  return /(goal|prompt|message|content|question|topic|instruction)/iu.test(name);
}

function humanizeFieldName(name: string) {
  return name
    .replace(/([a-z0-9])([A-Z])/gu, "$1 $2")
    .replace(/[_-]+/gu, " ")
    .replace(/\s+/gu, " ")
    .trim()
    .replace(/^./u, (firstLetter) => firstLetter.toUpperCase());
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
