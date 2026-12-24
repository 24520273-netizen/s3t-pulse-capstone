import { afterEach, describe, expect, it, vi } from "vitest";
import { resolve } from "node:path";
import { capstoneRoot, configuredWorkspace, configuredAuditOrigin } from "../src/workspace.js";
import { readApprovedSource } from "../src/tools/source-access.js";
import { createAccessibilityProposal } from "../src/tools/a11y-patch.js";

afterEach(() => vi.unstubAllEnvs());
describe("Capstone MCP workspace integration", () => {
  it("derives the actual capstone root independently of process cwd", () => {
    expect(capstoneRoot()).toBe(resolve("."));
    vi.stubEnv("MCP_WORKSPACE_ROOT", "");
    expect(configuredWorkspace()).toBe(capstoneRoot());
  });
  it("reads only the explicit capstone HTML target", async () => {
    expect(await readApprovedSource(capstoneRoot(), "apps/web/index.html")).toContain('<html lang="en">');
    await expect(readApprovedSource(capstoneRoot(), "apps/api/.env")).rejects.toThrow();
    await expect(readApprovedSource(capstoneRoot(), "../Lab6_HW/Homework2/.env")).rejects.toThrow();
  });
  it("accepts the capstone HTML path for a supported targeted proposal", () => {
    const proposal = createAccessibilityProposal("apps/web/index.html", '<img src="logo.svg">');
    expect(proposal.diff).toContain("+++ b/apps/web/index.html");
    expect(proposal.after).toContain('alt="Demo logo"');
  });
  it.each(["https://example.com", "http://localhost:5173", "http://127.0.0.1:5173/path", "http://user:password@127.0.0.1:5173"])("rejects unsafe configured audit origin %s", input => {
    vi.stubEnv("MCP_AUDIT_ORIGIN", input);
    expect(() => configuredAuditOrigin()).toThrow();
  });
  it("defaults to the real capstone web origin", () => {
    vi.stubEnv("MCP_AUDIT_ORIGIN", "");
    expect(configuredAuditOrigin()).toBe("http://127.0.0.1:5173");
  });
});
