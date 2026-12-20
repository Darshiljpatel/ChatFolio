# Adapter selector maintenance

Adapters live in `src/adapters`. Each adapter uses an exact host list, a conversation root and distinct markers for message roles. The ChatGPT adapter has separate candidates for legacy and newer thread markup. Other providers share `semantic-adapter.ts`. Shared content parsing lives in `read-blocks.ts`, and file-card evidence lives in `pdf-files.ts`.

## Update a changed site

1. Open a synthetic chat and inspect the rendered DOM on the approved host. Record only the relevant tags, attributes and nesting. Use synthetic filenames and remove signed links, conversation IDs and account data from fixtures.
2. Update the smallest relevant adapter. Prefer semantic elements and stable attributes. Leave hidden branches, composer controls, citations and unrelated artifact panels outside capture.
3. Add a fixture for the changed markup. Include a missing capability, repeated content or identical filenames when relevant. Check transcript, generated PDF and uploaded PDF outcomes independently.
4. Preserve the exact host and download destination checks. For file actions, retest source identity after navigation, control removal and repeated requests.
5. Run lint, type checking, unit tests, the production build and the isolated Chrome suite. Update the platform matrix and QA notes with the actual evidence. Record signed-in observations separately from fixture checks.
