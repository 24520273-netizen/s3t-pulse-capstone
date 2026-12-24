# Self-recorded Reel contract

- Preserve the existing four synthetic demo fixtures.
- Add the user's uploaded clip as a separate Reel.
- Original asset: https://res.cloudinary.com/vtjovhkr/video/upload/v1798110934/IMG_5978.mov
- User-provided Cloudinary metadata: 1080x1920, 60 FPS, 17.056667 seconds.
- Metadata confirms the source frame rate; browser playback remains to be verified.
- Use sourceType "self-recorded" for the new clip.
- Keep HUD telemetry explicitly labeled as synthetic.
- Both API and web schemas must accept the new source type.
- Existing synthetic records must remain compatible.
- Seed the new record idempotently without overwriting existing records or endorsements.
- Automated tests use fixtures and mocked requests, not live video playback.
