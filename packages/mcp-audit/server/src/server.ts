import { McpServer } from "@modelcontextprotocol/server";

import {
  emptyInputSchema,
  pathInputSchema,
  routeAuditInputSchema,
  routeAuditOutputSchema,
  secretScanOutputSchema,
  accessibilityProposalSchema
} from "./tools/schemas.js";

import {
  readApprovedSource,
  SourceAccessError
} from "./tools/source-access.js";


import {
  createAccessibilityProposal
} from "./tools/a11y-patch.js";

function success<T extends Record<string, unknown>>(
  output: T
) {
  return {
    content: [{
      type: "text" as const,
      text: JSON.stringify(output)
    }],
    structuredContent: output
  };
}

function toolError(error: unknown) {
  const message =
    error instanceof SourceAccessError
      ? error.message
      : "Unable to complete requested operation";

  return {
    isError: true as const,
    content: [{
      type: "text" as const,
      text: message
    }]
  };
}

export function createServer(
  demoRoot: string,
  options: { auditOrigin?: string } = {}
): McpServer {
  const server = new McpServer({
    name: "s3t-pulse-developer-mcp",
    version: "1.0.0"
  });

  const auditOrigin =
    options.auditOrigin ?? "http://127.0.0.1:5173";

  server.registerTool(
    "scan_env_secrets",
    {
      description: "Scan the configured workspace using AST and regex. Never disclose secret values.",
      inputSchema: emptyInputSchema,
      outputSchema: secretScanOutputSchema,
      annotations: {
        readOnlyHint: true
      }
    },
    async () => {
      try {
        const { scanSecrets } = await import("./tools/secret-scanner.js");
        return success(
          secretScanOutputSchema.parse(
            await scanSecrets(demoRoot)
          )
        );
      } catch (error) {
        return toolError(error);
      }
    }
  );

  server.registerTool(
    "audit_wcag_route",
    {
      description: "Audit a permitted local route using Playwright accessibility data.",
      inputSchema: routeAuditInputSchema,
      outputSchema: routeAuditOutputSchema,
      annotations: {
        readOnlyHint: true
      }
    },
    async ({ url }) => {
      try {
        const { auditRoute } = await import("./tools/route-audit.js");
        return success(
          routeAuditOutputSchema.parse(
            await auditRoute(url, auditOrigin)
          )
        );
      } catch (error) {
        return toolError(error);
      }
    }
  );

  server.registerTool(
    "propose_a11y_patch",
    {
      description: "Generate a targeted unified diff. Applying the repair requires explicit human approval through the QA agent.",
      inputSchema: pathInputSchema,
      outputSchema: accessibilityProposalSchema,
      annotations: {
        readOnlyHint: false
      }
    },
    async ({ path }) => {
      try {
        if (path !== "index.html" && path !== "apps/web/index.html") {
          throw new SourceAccessError(
            "Patch path not allowed",
            "denied"
          );
        }

        const before = await readApprovedSource(
          demoRoot,
          path
        );

        return success(
          accessibilityProposalSchema.parse(
            createAccessibilityProposal(path, before)
          )
        );
      } catch (error) {
        return toolError(error);
      }
    }
  );

  return server;
}
