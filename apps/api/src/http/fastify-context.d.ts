import "fastify";

import type { AuthContext } from "./auth-placeholder";

declare module "fastify" {
  interface FastifyRequest {
    auth: AuthContext;
  }
}
