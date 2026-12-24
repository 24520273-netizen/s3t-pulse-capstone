# Step 12 verification

## Implementation

C30-C32 implemented. Strict input/output Zod schemas; native runtime adapters;
AbortSignal registration/execution cleanup; read-only existing dossier/reel API
services; browser modal consent before local staging. No network mutation is
exposed. Submission remains the existing authenticated human appeal form.

## Evidence and distinctions

- `evidence/step12/gates.json`: actual command exit codes for all regression gates.
- Vitest: 308 tests in 47 files, including 23 Browser WebMCP boundary tests.
- Playwright: 11 E2E tests. The Browser WebMCP scenario injects the registration
  runtime and mocks dossier HTTP, but uses the real browser confirmation dialog.
  Automated acceptance of that dialog is test approval, not a human's live consent.
- `native-probe.json` and two screenshots: actual Chromium 160.0.8195.19,
  no API injection. Default browser correctly reports unavailable. Experimental
  flags expose `document.modelContext`; native discovery lists exactly the three
  required tools. Both read-only tools execute through the actual native API
  against the existing capstone API and database; dossier identity and synthetic
  telemetry labels are asserted. No page errors occur.
- `window.toolManager` is not available in this Chromium build: its current-draft
  metadata shape is covered by adapter tests, not claimed as native verification.
- `red.txt`: after the initial sandbox startup failure, RED was replayed with the
  registry withheld, then restored for GREEN. This is disclosed in the failure audit.

## Limits

The prior local MongoDB replica set was restarted from its existing data after
the user supplied its location. The hello command verified s3t-rs and writable
primary on port 27018; no replica-set initialization or data reset occurred.
The probe starts the existing API and web, executes both read-only native tools,
then stops only its own API/web processes. Existing Step 11 evidence is preserved.
No new Firebase/Cloudinary/Pusher mutation verification is claimed.
The capstone contains no timestamped ban/handcam endpoint; the timeline tool
explicitly returns `timestampComparisonAvailable: false` with the actual dossier.
Browser modal consent is application consent, not a WebMCP approval API or an
authorization boundary against a browser automation tool that can accept dialogs.
It only allows a local draft; server mutations retain existing authentication.
Native approval is deliberately not automated or claimed as a real human action.

The old reels/football E2E screenshots now use Playwright output directories so
regression runs cannot overwrite evidence from completed Steps 8 and 10.
