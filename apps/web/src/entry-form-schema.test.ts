import assert from "node:assert/strict";
import test from "node:test";

import type { AgentEntry } from "@agents-use/shared";

import { collectFormInput, getEntryFormModel } from "./entry-form-schema";

function createEntry(overrides: Partial<AgentEntry> = {}): AgentEntry {
  return {
    id: "entry-1",
    key: "lesson-prep",
    name: "初中数学备课",
    description: "desc",
    category: "Workflow",
    status: "active",
    targetType: "workflow",
    targetId: "lesson-prep-workflow",
    inputSchema: {},
    artifactSchema: {},
    detailConfig: {
      mode: "form"
    },
    sortOrder: 10,
    ...overrides
  };
}

test("getEntryFormModel 会解包 runtime schema 并生成嵌套字段", () => {
  const model = getEntryFormModel(
    createEntry({
      inputSchema: {
        json: {
          type: "object",
          required: ["context", "grade"],
          properties: {
            grade: {
              type: "string",
              enum: ["初一", "初二", "初三"]
            },
            context: {
              type: "object",
              required: ["problemType"],
              properties: {
                problemType: {
                  type: "string"
                },
                prompt: {
                  type: "string",
                  description: "补充上下文"
                }
              }
            }
          }
        }
      },
      detailConfig: {
        mode: "form",
        initialInput: {
          grade: "初三",
          context: {
            prompt: "关注压轴题"
          }
        }
      }
    })
  );

  assert.equal(model.mode, "fields");
  assert.equal(model.fields[0]?.kind, "select");
  assert.equal(model.fields[1]?.kind, "group");

  if (model.mode !== "fields" || model.fields[1]?.kind !== "group") {
    return;
  }

  assert.equal(model.fields[1].children[0]?.kind, "text");
  assert.equal(model.fields[1].children[1]?.kind, "textarea");
});

test("getEntryFormModel 会将复杂数组节点回退为局部 JSON 编辑", () => {
  const model = getEntryFormModel(
    createEntry({
      inputSchema: {
        type: "object",
        properties: {
          sections: {
            type: "array",
            items: {
              type: "object",
              properties: {
                title: {
                  type: "string"
                }
              }
            }
          }
        }
      }
    })
  );

  assert.equal(model.mode, "fields");

  if (model.mode !== "fields") {
    return;
  }

  assert.equal(model.fields[0]?.kind, "json");
});

test("collectFormInput 会拼装嵌套对象并解析局部 JSON 节点", () => {
  const model = getEntryFormModel(
    createEntry({
      inputSchema: {
        type: "object",
        required: ["grade", "context"],
        properties: {
          grade: {
            type: "string",
            enum: ["初一", "初二", "初三"]
          },
          tags: {
            type: "array",
            items: {
              type: "string"
            }
          },
          context: {
            type: "object",
            required: ["problemType"],
            properties: {
              problemType: {
                type: "string"
              },
              payload: {
                type: "array",
                items: {
                  type: "object"
                }
              }
            }
          }
        }
      }
    })
  );

  if (model.mode !== "fields") {
    throw new Error("expected fields model");
  }

  const formData = new FormData();
  formData.set("field:grade", "初三");
  formData.set("field:tags", "函数综合题, 压轴题");
  formData.set("field:context.problemType", "函数综合题");
  formData.set("field:context.payload", "[{\"step\":\"analyze\"}]");

  assert.deepEqual(collectFormInput(model, formData), {
    grade: "初三",
    tags: ["函数综合题", "压轴题"],
    context: {
      problemType: "函数综合题",
      payload: [{ step: "analyze" }]
    }
  });
});
