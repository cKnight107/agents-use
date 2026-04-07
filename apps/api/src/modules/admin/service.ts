import type { AgentEntry, RuntimeTargetCandidate, RuntimeWorkflowDetail } from "@agents-use/shared";
import {
  createMastraGateway,
  type MastraGateway,
  type MastraGatewayIdentity
} from "@agents-use/ai-sdk";
import {
  createPrismaProductDomainRepository,
  ProductDomainRepository
} from "@agents-use/database";

import type { AuthRole } from "../../http/auth-placeholder";
import { syncMastraWorkflowEntries } from "../agent-entries/service";

export type AdminCatalogIdentity = {
  userId: string;
  role?: AuthRole;
};

export type AdminCatalog = {
  getWorkflowDetail(
    workflowId: string,
    identity: AdminCatalogIdentity
  ): Promise<RuntimeWorkflowDetail>;
  listAgentEntries(identity: AdminCatalogIdentity): Promise<AgentEntry[]>;
  listWorkflowTargets(identity: AdminCatalogIdentity): Promise<RuntimeTargetCandidate[]>;
};

export type AdminCatalogOptions = {
  gateway?: MastraGateway;
  repository?: ProductDomainRepository;
};

export function createAdminCatalog(
  options: AdminCatalogOptions = {}
): AdminCatalog {
  const gateway = options.gateway ?? createMastraGateway();
  const repository = options.repository ?? createPrismaProductDomainRepository();

  return {
    async listAgentEntries(identity) {
      await syncMastraWorkflowEntries(gateway, repository, toMastraIdentity(identity));

      return repository.listAgentEntries();
    },
    async listWorkflowTargets(identity) {
      const effectiveIdentity = toMastraIdentity(identity);
      const workflows = await gateway.listWorkflows({
        identity: effectiveIdentity
      });

      await syncMastraWorkflowEntries(
        gateway,
        repository,
        effectiveIdentity,
        workflows
      );

      return workflows;
    },
    async getWorkflowDetail(workflowId, identity) {
      return gateway.getWorkflowDetail({
        identity: toMastraIdentity(identity),
        workflowId
      });
    }
  };
}

function toMastraIdentity(identity: AdminCatalogIdentity): MastraGatewayIdentity {
  return identity.role === undefined
    ? { userId: identity.userId }
    : { userId: identity.userId, role: identity.role };
}
