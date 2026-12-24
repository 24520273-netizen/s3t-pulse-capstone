# Step 11 - Persistent data and live integrations

## Data
- Use local replica set s3t-rs on port 27018.
- Application database: s3t_pulse_capstone.
- Test database: s3t_pulse_capstone_test.
- Preserve the existing MongoDB service on port 27017.
- Persist football snapshots in the streaks collection.
- Persist football event receipts for durable deduplication.
- Apply each new football event and its receipt in one transaction.
- Reject reuse of an event ID with a different payload or actor.
- Keep all football content identified as simulated.

## Authentication
- Require Firebase ID token authentication before football mutations.
- Preserve existing authenticated media, appeal and endorsement routes.
- Keep credentials and test passwords out of Git and evidence.

## Realtime
- Observe committed MongoDB changes.
- Publish post events from the Change Streams worker.
- Notify Reels and Football clients when their data changes.
- Re-read authoritative API snapshots after subscription or reconnect.
- Clean up subscriptions and pending requests on unmount.
- Do not claim durable exactly-once Pusher delivery.

## Verification
- Run the existing three real MongoDB concurrency tests.
- Test football persistence, deduplication and transaction concurrency.
- Test actual MongoDB change notifications.
- Run all existing quality gates.
- Verify two browser sessions with real Firebase, Cloudinary and Pusher.
- Save actual results rather than marking unexecuted checks as passed.
