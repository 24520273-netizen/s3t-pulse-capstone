import {
  createAccessibilityProposal,
  type AccessibilityProposal
} from "../../server/src/tools/a11y-patch.js";

import {
  accessibilityProposalSchema
} from "../../server/src/tools/schemas.js";

import { randomUUID } from "node:crypto";
import {
  readFile,
  writeFile,
  rename,
  rm
} from "node:fs/promises";

import {
  dirname,
  join
} from "node:path";

import {
  resolveApprovedPath
} from "../../server/src/tools/source-access.js";

export type Patch = {
  path: string;
  before: string;
  after: string;
};

export type ApprovalRequest = {
  id: string;
  patch: Patch;
  expiresAt: number;
};

export interface ApprovalGate {
  propose(patch: Patch): Promise<ApprovalRequest>;

  decide(
    id: string,
    decision: "approve" | "deny"
  ): Promise<void>;

  apply(id: string, patch: Patch): Promise<void>;
}

export type ApprovalOptions = {
  now: () => number;
  ttlMs: number;
};

type ApprovalState =
  | "pending"
  | "approved"
  | "denied"
  | "consumed";

type ApprovalRecord = ApprovalRequest & {
  state: ApprovalState;
};

export function createApprovalGate(
  demoRoot: string,
  options: ApprovalOptions
): ApprovalGate {
  const requests =
    new Map<string, ApprovalRecord>();

  const activePaths = new Set<string>();

  function findRequest(id: string) {
    const request = requests.get(id);

    if (!request) {
      throw new Error("Approval not found");
    }

    return request;
  }

  function checkExpiry(request: ApprovalRecord) {
    if (options.now() >= request.expiresAt) {
      throw new Error("Approval expired");
    }
  }

  function samePatch(a: Patch, b: Patch) {
    return (
      a.path === b.path &&
      a.before === b.before &&
      a.after === b.after
    );
  }

  return {
    async propose(patch) {
      const proposed = { ...patch };

      const target = await resolveApprovedPath(
        demoRoot,
        proposed.path
      );

      if (
        Buffer.byteLength(proposed.after, "utf8")
          > 256 * 1024
      ) {
        throw new Error("Patch size not allowed");
      }

      const current = await readFile(
        target,
        "utf8"
      );

      if (current !== proposed.before) {
        throw new Error("Stale source content");
      }

      const request: ApprovalRecord = {
        id: randomUUID(),
        patch: proposed,
        expiresAt:
          options.now() + options.ttlMs,
        state: "pending"
      };

      requests.set(request.id, request);

      return {
        id: request.id,
        patch: { ...request.patch },
        expiresAt: request.expiresAt
      };
    },

    async decide(id, decision) {
      const request = findRequest(id);

      checkExpiry(request);

      if (request.state !== "pending") {
        throw new Error(
          "Approval already decided or consumed"
        );
      }

      if (
        decision !== "approve" &&
        decision !== "deny"
      ) {
        throw new Error("Invalid approval decision");
      }

      request.state =
        decision === "approve"
          ? "approved"
          : "denied";
    },

    async apply(id, patch) {
      const request = findRequest(id);

      if (request.state === "consumed") {
        throw new Error("Approval already consumed");
      }

      if (request.state === "denied") {
        throw new Error("Approval denied");
      }

      if (request.state !== "approved") {
        throw new Error("Patch not approved");
      }

      checkExpiry(request);

      if (!samePatch(request.patch, patch)) {
        throw new Error("Modified patch mismatch");
      }

      const approved = request.patch;

      if (activePaths.has(approved.path)) {
        throw new Error("Source is already being updated");
      }

      request.state = "consumed";
      activePaths.add(approved.path);

      let temporary: string | undefined;

      try {
        const target = await resolveApprovedPath(
          demoRoot,
          approved.path
        );

        const current = await readFile(
          target,
          "utf8"
        );

        if (current !== approved.before) {
          throw new Error("Stale source content");
        }

        temporary = join(
          dirname(target),
          `.patch-${randomUUID()}.tmp`
        );

        await writeFile(
          temporary,
          approved.after,
          {
            encoding: "utf8",
            flag: "wx"
          }
        );

        const verifiedTarget =
          await resolveApprovedPath(
            demoRoot,
            approved.path
          );

        const verifiedSource =
          await readFile(verifiedTarget, "utf8");

        if (
          verifiedTarget !== target ||
          verifiedSource !== approved.before
        ) {
          throw new Error("Source changed");
        }

        checkExpiry(request);

        await rename(temporary, target);

      } finally {
        activePaths.delete(approved.path);

        if (temporary) {
          await rm(temporary, { force: true });
        }
      }
    }
  };
}

export type A11yApprovalRequest = {
  id: string;
  patch: AccessibilityProposal;
  expiresAt: number;
};

export function createA11yApprovalGate(
  demoRoot: string,
  options: ApprovalOptions
) {
  const gate = createApprovalGate(demoRoot, options);

  function validate(
    proposal: AccessibilityProposal
  ): AccessibilityProposal {
    const parsed =
      accessibilityProposalSchema.parse(proposal);

    const expected = createAccessibilityProposal(
      parsed.path,
      parsed.before
    );

    if (
      parsed.after !== expected.after ||
      parsed.diff !== expected.diff
    ) {
      throw new Error("Invalid accessibility patch");
    }

    return parsed;
  }

  return {
    async propose(
      proposal: AccessibilityProposal
    ): Promise<A11yApprovalRequest> {
      const validated = validate(proposal);

      const request = await gate.propose(validated);

      return {
        id: request.id,
        expiresAt: request.expiresAt,
        patch: { ...validated }
      };
    },

    async decide(
      id: string,
      decision: "approve" | "deny"
    ): Promise<void> {
      await gate.decide(id, decision);
    },

    async apply(
      id: string,
      proposal: AccessibilityProposal
    ): Promise<void> {
      const validated = validate(proposal);

      await gate.apply(id, validated);
    }
  };
}
