# AI2PDF quality assurance

Tests used synthetic notes and PDF files in isolated Chrome 159 on Windows, with Node.js 22.20.0 and npm 10.9.3. Provider evidence is tracked independently for conversation export, assistant-generated PDFs and uploaded originals in [AI2PDF.md](AI2PDF.md#platform-matrix).

## Results

| Check | Evidence |
| --- | --- |
| Lint, strict TypeScript, unit and DOM tests, and production build | 41 automated tests passed. The build checked manifest references, workspace assets, the standalone probe and sample module exclusion. |
| 200 displayed turns and long code | Production Chrome opened the populated workspace in 348–986 ms across two runs in this fixture. The full 9,600-character code block was present. |
| Lifecycle and isolation | The production smoke test covers worker shutdown and reconnection, copied-session rejection, navigation during rescan, an empty conversation, source closure and routing cleanup when the workspace closes. |
| Keyboard, layout and images | Chrome verified arrow-key tab navigation, 200% zoom without document overflow, and a placeholder for an oversized opted-in image. Earlier Chrome tests covered 375 px and 1280 px layouts and keyboard file and message selection. |
| Conversation PDF | Chrome produced a six-page fixture with searchable answer text, repeated table headers and page numbers. The question and extension controls were absent. Pages 1, 4 and 6 were visually inspected. STEM fixtures checked math rendering, code, Hindi extraction and image fallbacks. |
| Existing PDFs | Production Chrome waited for a site click and saved matching bytes for generated and uploaded fixture PDFs. Preview-only and filename-only cards had distinct actions. Unit fixtures covered permission refusal, lost routes, failed and cancelled downloads, duplicate prevention and batch stopping. |
| Study exports | Isolated Chrome preserved two source captures in one workspace and created Markdown and DOCX. Microsoft Word opened the synthetic DOCX read-only and found both native tables. |
| Permissions, storage and requests | The manifest requires `activeTab` and `scripting` and offers `downloads` on demand. It declares no host permissions or background content scripts. Chrome's captured workspace traffic used extension-local resources, and IndexedDB contained only routing metadata in the scan test. The npm registry reported zero known production dependency advisories at the time of the check. |

## Fixes found during QA

- Chrome occasionally left a message pending after retaining the previous page in its back-forward cache. The worker now bounds the wait and the workspace clears the old preview when access fails.
- Workspace tab closure and source switching now release routing records and ask the connected source document to release its attachment references. A failed attempt to reuse a workspace also clears the unused route.

## Signed-in checks still pending

- Real provider DOM variants, artifacts and live transfers remain unverified. Tests of allowlisted direct downloads, permission denial and worker-restart deduplication used simulated download API responses. Native generated and uploaded fixture transfers were verified byte for byte.
- The browser's interactive Save as PDF dialog is a manual check. Automated PDF verification used Chromium's print output from the production print view.
- Experimental Copilot support covers light DOM. Providers can change selectors or offer different file controls across accounts. PDF MIME metadata alone does not verify file bytes.

## Reproduce

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run test:chrome
```

The browser test uses a fresh temporary profile and supplies synthetic HTML to that profile only. It requires a Chrome version that supports the DevTools extension commands. If Chrome is installed outside its standard path, set `AI2PDF_CHROME` to the full path to `chrome.exe`. Pass an extracted build directory after `--` to test that copy.

## Release candidate 0.1.0

The local ZIP contains `manifest.json` at the root. All 76 extracted files matched the production build byte for byte. Chrome loaded the clean extraction, rendered the 200-turn fixture in 460 ms, and passed the production smoke suite. Lint, strict TypeScript and all 41 automated tests were rerun successfully.
