import assert from "node:assert/strict";
import test from "node:test";

import {
  mergeRuntimeSchemaWithOverlay,
  toRuntimeSchemaRecord
} from "./runtime-schema";

test("toRuntimeSchemaRecord 会解包 json 包装层", () => {
  const schema = toRuntimeSchemaRecord({
    json: {
      type: "object",
      required: ["grade"],
      properties: {
        grade: {
          type: "string",
          enum: ["初一", "初二", "初三"]
        }
      }
    }
  });

  assert.equal(schema.type, "object");
  assert.deepEqual(schema.required, ["grade"]);
  assert.deepEqual(schema.properties, {
    grade: {
      type: "string",
      enum: ["初一", "初二", "初三"]
    }
  });
});

test("toRuntimeSchemaRecord 会递归规范化嵌套包装层", () => {
  const schema = toRuntimeSchemaRecord({
    type: "object",
    properties: {
      payload: {
        json: {
          type: "object",
          properties: {
            city: {
              type: "string"
            }
          }
        }
      }
    }
  });

  assert.deepEqual(schema.properties, {
    payload: {
      type: "object",
      properties: {
        city: {
          type: "string"
        }
      }
    }
  });
});

test("mergeRuntimeSchemaWithOverlay 保留 runtime 结构约束并合并元数据", () => {
  const schema = mergeRuntimeSchemaWithOverlay(
    {
      type: "object",
      required: ["grade"],
      properties: {
        grade: {
          type: "string",
          enum: ["初一", "初二", "初三"]
        },
        imageUrl: {
          type: "string",
          format: "uri"
        }
      }
    },
    {
      type: "object",
      required: ["imageUrl"],
      properties: {
        grade: {
          title: "授课年级",
          placeholder: "请选择年级"
        },
        imageUrl: {
          description: "公网可访问的题目图片地址"
        },
        injectedField: {
          type: "string"
        }
      }
    }
  );

  assert.equal(schema.type, "object");
  assert.deepEqual(schema.required, ["grade", "imageUrl"]);
  assert.deepEqual(schema.properties, {
    grade: {
      title: "授课年级",
      placeholder: "请选择年级",
      type: "string",
      enum: ["初一", "初二", "初三"]
    },
    imageUrl: {
      description: "公网可访问的题目图片地址",
      type: "string",
      format: "uri"
    }
  });
});
