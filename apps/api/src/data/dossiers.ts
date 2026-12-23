export const dossiers = Object.freeze([
  Object.freeze({
    id: "himass",
    playerName: "Himass",
    caseId: "DEMO-001",
    category: "Sample review A",
    status: "Under review",
    reviewStage: "Initial assessment",
    summary: "Fictional case record for demonstrating the tribunal workflow.",
    evidence: Object.freeze([
      "Sample review document A",
      "Sample match record A",
      "Sample appeal statement A"
    ]),
    metrics: Object.freeze({
      incidentSeverity: 40,
      evidenceStrength: 60,
      sanctionSeverity: 80
    }),
    slaDurationMs: 10800000
  }),
  Object.freeze({
    id: "tanvuu",
    playerName: "TanVuu",
    caseId: "DEMO-002",
    category: "Sample review B",
    status: "Pending assessment",
    reviewStage: "Document review",
    summary: "Fictional case record for testing a separate dossier route.",
    evidence: Object.freeze([
      "Sample review document B",
      "Sample match record B",
      "Sample appeal statement B"
    ]),
    metrics: Object.freeze({
      incidentSeverity: 30,
      evidenceStrength: 75,
      sanctionSeverity: 50
    }),
    slaDurationMs: 14400000
  })
]);
