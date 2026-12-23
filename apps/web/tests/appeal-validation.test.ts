import { describe, expect, it } from "vitest";
import { appealSchema } from "../src/domain/appeal";

const valid = {
  dossierId: "himass",
  reason: "procedural",
  description:
    "Academic demonstration request for a fictional case review.",
  evidenceReference: "",
  confirmation: true
};

describe("Dossier appeal validation", () => {
  it("accepts a complete academic demonstration request", () => {
    expect(appealSchema.safeParse(valid).success).toBe(true);
  });

  it("normalizes surrounding whitespace", () => {
    const result = appealSchema.safeParse({
      ...valid,
      dossierId: " himass ",
      description: `  ${valid.description}  `,
      evidenceReference: " demo-document "
    });

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data).toEqual({
        ...valid,
        evidenceReference: "demo-document"
      });
    }
  });

  it.each([
    { dossierId: "" },
    { reason: "invalid-reason" },
    { description: "Too short" },
    { description: " ".repeat(40) },
    { description: "a".repeat(1001) },
    { evidenceReference: "a".repeat(301) },
    { confirmation: false },
    { unexpected: true }
  ])("rejects invalid input %#", invalid => {
    expect(appealSchema.safeParse({
      ...valid,
      ...invalid
    }).success).toBe(false);
  });

  it("requires an evidence reference for new evidence", () => {
    expect(appealSchema.safeParse({
      ...valid,
      reason: "new-evidence",
      evidenceReference: ""
    }).success).toBe(false);
  });

  it("accepts new evidence with a reference", () => {
    expect(appealSchema.safeParse({
      ...valid,
      reason: "new-evidence",
      evidenceReference: "demo-document"
    }).success).toBe(true);
  });
});
