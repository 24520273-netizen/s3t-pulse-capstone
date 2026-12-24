# Step 16 deployment contract

## Target
- Serve the built React web app and Express API from one Render service.
- Keep the existing web, API and MCP workspace boundaries.
- Use Node.js 24 and the existing locked dependencies.

## Runtime
- HOST defaults to 127.0.0.1 for local development.
- Render uses HOST=0.0.0.0 and its provided PORT.
- SERVE_WEB defaults to false; enable it explicitly for staging.
- When enabled, a missing web build must fail startup clearly.

## Routing
- Browser navigation and refresh must load the React shell.
- Built assets must be served correctly.
- Unknown API routes must keep returning JSON 404 responses.
- Missing assets and hidden files must not return the React shell.
- Protected API mutations must still require authentication.
- Local API-only behavior remains the default.

## Services and credentials
- Use Atlas with the existing supported standard mongodb:// URI policy.
- Preserve MongoDB Change Streams, Firebase, Cloudinary and Pusher.
- Keep Firebase credentials in a hosting secret file.
- Never commit actual credentials or environment files.

## Verification
- Follow Contract -> RED -> GREEN -> Refactor.
- Local routing tests use temporary HTML/assets and mocked API dependencies.
- Local tests do not establish live deployment success.
- Live staging and service checks remain pending until actually verified.
- Final screenshots and exported evidence remain deferred.
- The retained device video has a verified 60 FPS source.
- Handcam footage showing hands operating controls remains incomplete.
