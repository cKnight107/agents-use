import assert from "node:assert/strict";
import test from "node:test";

import { __routeInternals } from "../app/api/chat/[agentId]/route";

test("buildMastraChatUrl 会拼出 chatRoute 地址", () => {
  assert.equal(
    __routeInternals.buildMastraChatUrl("http://127.0.0.1:4111/", "weather-agent"),
    "http://127.0.0.1:4111/chat/weather-agent"
  );
});

test("buildProductApiHeaders 会透传认证相关请求头", () => {
  const headers = __routeInternals.buildProductApiHeaders(
    new Headers({
      authorization: "Bearer user-token",
      cookie: "session=abc",
      "x-user-id": "user-1",
      "x-user-role": "admin"
    })
  );

  assert.equal(headers.get("authorization"), "Bearer user-token");
  assert.equal(headers.get("cookie"), "session=abc");
  assert.equal(headers.get("x-user-id"), "user-1");
  assert.equal(headers.get("x-user-role"), "admin");
  assert.equal(headers.get("content-type"), "application/json");
});

test("copyProxyHeaders 会过滤 hop-by-hop 响应头", () => {
  const headers = __routeInternals.copyProxyHeaders(
    new Headers({
      "content-type": "text/event-stream",
      "cache-control": "no-cache",
      connection: "keep-alive",
      "content-length": "123"
    })
  );

  assert.equal(headers.get("content-type"), "text/event-stream");
  assert.equal(headers.get("cache-control"), "no-cache");
  assert.equal(headers.has("connection"), false);
  assert.equal(headers.has("content-length"), false);
});
