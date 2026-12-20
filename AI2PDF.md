# AI2PDF project record

AI2PDF is a Chrome extension in the ChatFolio repository. Start with ChatGPT and deliver the three PDF workflows before expanding to other providers.

## PDF workflows

| Workflow | Scope |
| --- | --- |
| A · Conversation transcript | Create a new, searchable PDF from selected conversation content rendered on the source page. |
| B · Assistant-generated PDF | Obtain an existing PDF offered by the assistant through an available site action. |
| C · User-uploaded PDF | Retrieve the existing uploaded PDF when the site exposes an authorized route to the original. |

Keep A, B and C independent in the UI and in verification. Label previews as previews and explain missing downloads. Never reconstruct a missing original from chat text.

## Standing rules

- Read this record and inspect the workspace and Git status before each step. Preserve unrelated changes. Implement only the requested step, run applicable checks, fix failures within scope and stop before the next step.
- Update the checklist, commands, decisions, blockers and capability evidence after each step. Report changed files, actual check outcomes, a short manual check, one concept in plain language and remaining limitations. Identify unrun checks explicitly.
- Use synthetic notes and files for tests. Use sanitized representative markup where appropriate. Never publish or use private chats as test data. Do not publish the extension or release.
- Use visible, user-authorized content and ordinary site controls. Never read cookies, intercept traffic, call private endpoints, guess file URLs or bypass restrictions. Treat all source-page data as untrusted. Keep conversation content and signed links out of logs and navigation parameters.
- Keep core features local. Use no analytics, remote scripts, API keys or server. Introduce permissions only when a workflow needs them and document the reason.
- Record evidence separately for each provider and each workflow. A fixture test alone does not establish live support. Report partial capture, unavailable files and unverified live behavior explicitly.

## Architectural choices

- Use strict TypeScript, React, Vite, Manifest V3, local CSS and npm with a committed lockfile. Build a React workspace, a service worker and a standalone isolated content script. Start with `activeTab` and `scripting`.
- Use exact approved hosts and site-specific adapters behind shared validated contracts. Validate message senders and bind actions to the source tab, document, conversation and capture. Keep transcript snapshots in workspace memory and make routing resilient to service worker restarts.
- Use a structured block model for both the preview and the print view. Render through React, restrict link schemes and use Chromium's print dialog for the initial searchable PDF export.
- Keep attachment origin and available action separate. Relocate and revalidate the selected file at action time. Prefer native site download controls and request the optional `downloads` permission only if a supported direct download requires it.
- Use fixture and unit tests to cover parsing and edge cases. Verify the production bundle in Chromium when available and record live checks separately.

## Stage checklist

- [x] 01 · Record project rules and check the development environment.
- [x] 02 · Scaffold a loadable Chrome extension and toolbar-to-workspace flow.
- [x] 03 · Design the workspace and development-only synthetic examples.
- [x] 04 · Connect the source tab through validated contracts.
- [x] 05 · Capture the displayed ChatGPT conversation branch.
- [x] 06 · Select responses and edit the export draft.
- [x] 07 · Save a searchable conversation PDF.
- [x] 08 · Preserve equations, code and opt-in images.
- [x] 09 · Discover existing PDFs and classify attachment origin.
- [x] 10 · Download assistant-generated originals where available.
- [x] 11 · Retrieve uploaded originals where available and verify A, B and C independently.
- [x] 12 · Manage multiple downloads.
- [x] 13 · Add Gemini and Claude one at a time.
- [x] 14 · Add Perplexity, Microsoft Copilot, DeepSeek and Grok plus selected-text fallback.
- [x] 15 · Combine study notes and export Markdown and DOCX.
- [x] 16 · Run production-bundle QA and document results in `QA.md`.
- [x] 17 · Verify a clean release ZIP and write installation and privacy documentation.

## Platform matrix

Evidence states are **untested**, **fixture tested**, **live verified**, **limited** and **unavailable**. Add a check or observation for each status change. For limited or unavailable capabilities, record the specific constraint and whether it was observed in a fixture or live.

| Platform | A · Transcript | B · Generated PDF | C · Uploaded PDF |
| --- | --- | --- | --- |
| ChatGPT | Fixture tested | Fixture tested | Fixture tested |
| Gemini | Fixture tested | Fixture tested, native handoff | Fixture tested, native handoff |
| Claude | Fixture tested | Fixture tested, native handoff | Fixture tested, native handoff |
| Perplexity | Experimental, fixture tested | Experimental, fixture tested native handoff | Experimental, fixture tested native handoff |
| Microsoft Copilot | Experimental, fixture tested light DOM | Experimental, fixture tested native handoff | Experimental, fixture tested native handoff |
| DeepSeek | Experimental, fixture tested | Experimental, fixture tested native handoff | Experimental, fixture tested native handoff |
| Grok | Experimental, fixture tested | Experimental, fixture tested native handoff | Experimental, fixture tested native handoff |

## Development commands

Run these environment checks from the repository in Windows PowerShell.

```powershell
Set-Location 'D:\FUN PROJECTS\ChatFolio'
git status --short --branch
node --version
npm.cmd --version
git --version
```

| Command | Use |
| --- | --- |
| `npm.cmd ci` | Install the versions in `package-lock.json`. |
| `npm.cmd run dev` | Watch and rebuild the unpacked extension into `dist`. Reload the extension in Chrome to pick up changes. |
| `npm.cmd run lint` | Run ESLint. |
| `npm.cmd run typecheck` | Check strict TypeScript types. |
| `npm.cmd test` | Run the Vitest DOM tests. |
| `npm.cmd run build` | Build production assets into `dist` and verify the manifest references, workspace assets and standalone probe. |

See [README.md](README.md) for Windows installation, a manual toolbar check and DevTools instructions.

## Step 01 verification

- Confirmed the ChatFolio folder is its own Git repository and `main` tracks `origin/main` on GitHub. The prompt file was already untracked before Step 01.
- Verified Node.js `22.20.0`, npm `10.9.3` and Git `2.51.1.windows.1`. Found Chrome `159.0.8154.110` through its Windows application registration.
- Build, lint, typecheck, tests and unpacked loading are pending the Step 02 scaffold. No platform capability has been verified. No Step 01 blockers were found.

## Step 02 verification

- The toolbar action captures Chrome's source tab ID before opening the workspace and runs the isolated probe in the top frame. The workspace URL carries a random session ID in its fragment. The worker accepts a connection request only from the matching top-level extension workspace and checks that the original document is still accessible.
- Extension-local IndexedDB holds short-lived routing metadata for worker restarts. Records contain a random session ID, expiry and either the source tab and document IDs or a status. Sessions expire after one hour and later toolbar invocations remove expired records. The manifest permissions are `activeTab` and `scripting`.
- Verified clean installation from the lockfile, ESLint, strict type checking, nine DOM tests, watch-mode rebuilding and the production build with asset checks.
- Chrome 159 loaded the production unpacked extension in an isolated profile. A synthetic HTTPS tab opened a connected workspace. The probe stayed out of the page's main world, and the workspace reconnected after a forced worker restart. The workspace showed distinct status messages for a blocked page, a closed source tab, a changed document and an expired session. Conversation capture and PDF workflows remain untested.

## Step 03 verification

- Added Conversation and PDF files tabs, source hostname and scan status, message and file selection, a paper preview and disabled controls with visible explanations. The worker returns the verified source hostname as a display name and labels `chatgpt.com` as ChatGPT.
- The development build opens the synthetic workspace explicitly and offers seven scenarios. The production build checks the emitted module list to keep the sample module out of the release.
- ESLint, strict type checking, 17 DOM tests and the production build passed. Isolated Chrome verified arrow-key tab navigation, Space to toggle the selected message, arrow-key file selection, and layout at 1280 px and 375 px. The release opened normally from a synthetic HTTPS page and showed no sample content when opened with the development query parameter.
- Scanning, PDF export and file downloads are pending. Sample file cards contain no PDF payloads. The platform matrix continues to reflect untested capabilities.

## Step 04 verification

- Added the shared source contracts, adapter interface and exact HTTPS hostname matching. The worker binds the session to one workspace tab and forwards validated requests only to the original source tab and document. Conversation identity and opaque capture IDs are checked in the source document before file actions. No transcript is written to storage.
- Lint, type checking, 20 tests and the production build passed. Fixtures covered identical filenames in separate documents, malformed messages, stale captures, expiration and lookalike hosts. Isolated Chrome confirmed that a request reached the source document and that a duplicated workspace URL could not claim the session.
- The adapter registry will receive its first production reader in Step 05. File downloads remain disabled. Permissions are unchanged.

## Step 05 verification

- Added the ChatGPT reader, scan and rescan in the workspace, rendered-message count, boundary snippets and warnings about partial history, streaming and unknown roles. Users can load older history in the source tab and rescan.
- The legacy and newer DOM selectors are based on publicly reported markup. The public landing page exposed no conversation for inspection. The modern layout is a fixture-tested assumption, and the signed-in UI remains unverified. [Reported thread markup](https://github.com/nowledge-co/community/issues/942)
- Lint, type checking, 22 tests and the production build passed. Isolated Chrome captured visible fixture turns and excluded a hidden alternative. Fixtures also covered repeated text and explicit unknown roles. End-to-end PDF export remains untested.

## Step 06 verification

- The reader produces a structured tree for headings, paragraphs, nested lists, quotes, code, tables, emphasis and safe links. The React preview renders that tree and suppresses executable URLs, known private attachment URLs and signed links.
- Added ordered message selection, Answers only, single-answer selection, Shift ranges, draft title and block visibility editing, Undo and Reset. A rescan starts a new draft because message and block identities are scoped to the previous capture. The original page remains untouched.
- Lint, type checking, 25 tests and the production build passed. Fixtures covered hostile markup, nested lists, code whitespace, empty selection, undo and a conversation change after editing. Printing is pending Step 07.

## Step 07 verification

- Added the dedicated print view with shared content rendering, A4 and Letter paper, margin and text-size settings, white print output, dark preview, optional title, date and role labels. The Chrome dialog owns the save operation.
- Lint, type checking and the production build passed. Five DOM assertions initially matched the new print checkboxes instead of message checkboxes. Step 08 corrected those selectors and reran the suite. Isolated Chromium printed a synthetic six-page answers-only PDF. Extracted text contained the answer and excluded the prompt, hidden branch and extension controls. Windows PDF rendering showed repeated table headers and page counters on pages 1, 4 and 6. Signed-in conversation export remains unverified.

## Step 08 verification

- Bundled KaTeX with trust disabled and capped expansion, and bundled Prism for local syntax highlighting. The source reader prefers TeX annotations and renders a single visual layer. Unsupported or unusually long expressions use readable TeX. Rendering of scripts such as Devanagari depends on installed fonts. [KaTeX renderer options](https://katex.org/docs/options)
- Images are off by default. Opt-in capture copies already decoded raster pixels within size limits and shows an unavailable placeholder for blocked or incompatible images. It makes no additional image requests.
- Lint, type checking, 26 tests and the production build passed. Chromium rendered the synthetic fraction, matrix and C++ template, and displayed long-equation and inaccessible-image fallbacks. The printed PDF retained searchable C++ and Hindi text. The tests used synthetic pages only.

## Step 09 verification

- ChatGPT PDF discovery reads visible file cards and explicit download controls inside turns. The workspace groups assistant-generated, user-uploaded and unknown candidates and shows available evidence, size and the related message. Discovery makes no requests and starts no downloads.
- Lint, type checking, 27 tests and the production build passed. DOM fixtures covered identical names, MIME hints, signed extensionless links with visible file-card evidence, cited PDFs, hidden cards, disabled controls and ambiguous origin. Signed-in file-card layouts remain unverified.

## Step 10 verification

- Added locate, trusted site-control handoff and an optional Chrome direct download action for exact allowlisted HTTPS download anchors. The source document revalidates the control; the worker re-resolves a direct link immediately before starting. The session records only the Chrome download ID and an internal per-file reservation to prevent duplicate starts. The permission is requested only for direct user actions. [Chrome downloads API](https://developer.chrome.com/docs/extensions/reference/api/downloads)
- Lint, type checking, 30 tests and the production build passed. Unit fixtures covered permission denial, duplicates, expired or removed routes, interrupted downloads and unexpected MIME. In isolated Chrome, the native handoff waited for a site click and the saved PDF bytes matched the fixture. Live ChatGPT downloads and actual CDN transfers are unverified.

## Step 11 verification

- Uploaded cards use the shared original resolver when the site exposes a download. Preview-only cards guide the user to the preview control. Filename-only cards explain where to look for the original. The three ChatGPT workflows independently reached fixture-tested status.
- Lint, type checking, 31 tests and the production build passed. In isolated Chrome, a two-page fixture uploaded card and a generated card shared a filename. The upload action focused the correct turn and the saved bytes matched the original. Preview-only and filename-only behavior was checked in Chrome; disabled and removed upload routes were tested in DOM fixtures. Signed-in behavior remains unverified.

## Step 12 verification

- Added PDF filters, explicit multiple selection, a confirmation list and a sequential direct-download queue. Native actions remain a guided checklist. The queue stops before starting another file when stopped or when Chrome has not settled the current download. Chrome chooses filenames and resolves clashes with its uniquify mode. The extension supplies no filesystem path or forced extension.
- Lint, type checking, 33 tests and the production build passed. Batch fixtures covered success, cancellation, expiry and native items together. Additional tests covered stopping and persistent duplicate protection across a simulated worker restart and workspace tabs. Live multi-file direct downloads remain unverified.

## Step 13 verification

- Added Gemini on `gemini.google.com`, reran its fixtures and ChatGPT regressions, then added Claude on `claude.ai`. Exact public hostnames were accessible; signed-in conversation markup was unavailable. Selectors are based on published observations. Unassociated artifact panels stay outside transcript and file capture. [Gemini DOM observations](https://github.com/stevemayne/chat-export-extension) · [Claude DOM observations](https://github.com/JoonJ14/ai-conversation-navigator/blob/main/DOM-REFERENCE.md)
- Lint, type checking, 35 tests and the production build passed. Chrome produced searchable answers-only PDFs for both providers. Separate generated and uploaded fixture cards reached native handoff, and unsupported controls stayed unavailable. Real provider sessions and transfers remain unverified.

## Step 14 verification

- Added Perplexity, Copilot, DeepSeek and Grok one at a time, rerunning ChatGPT and adapter fixtures after each. These adapters are experimental. Copilot currently covers only accessible light DOM. Signed-in rendered markup and transfer availability remain unverified. [Perplexity](https://www.perplexity.ai/) · [Microsoft Copilot](https://copilot.com/) · [Published provider selectors](https://github.com/aprameyak/ai-context-bridge)
- Lint, type checking, 40 tests and the production build passed. The provider fixtures distinguish cited content from file cards, check generated and uploaded handoff independently, and leave missing downloads unavailable. Isolated Chrome verified that the explicit fallback used only selected text, preserved whitespace and excluded unselected page content. Lookalike hosts cannot activate known adapters.

## Step 15 verification

- Added an in-memory study collection with explicit add, editable section titles, reordering, removal, contents and combined print. A new toolbar invocation reuses the existing workspace and replaces the source connection while retaining explicitly added sections. The Chrome minimum is now 116 for extension context discovery. [Chrome `runtime.getContexts`](https://developer.chrome.com/docs/extensions/reference/api/runtime#method-getContexts)
- Added Markdown and native DOCX exports plus an undoable introductory-paragraph trim. Markdown uses TeX fences; DOCX uses readable TeX text. Both formats show image placeholders. Document generation is local.
- Lint, type checking, 41 tests and the production build passed. A Chrome integration check initially exposed stale sender URLs after switching a workspace source; the fix uses the pre-bound tab for an existing session and invalidates the previous route. The rerun preserved two captures in one workspace and exported both formats. Markdown fences, overlapping message IDs and native DOCX structure were checked. Microsoft Word opened the synthetic DOCX read-only and reported both native tables.

## Step 16 verification

- Added an isolated production Chrome smoke suite and recorded its results in [QA.md](QA.md). The suite covers 200 turns, long code, keyboard navigation, 200% zoom, oversized images, worker restart, copied sessions, navigation, source closure, and storage and network checks.
- Fixed a rescan that could wait indefinitely for a prior document retained by Chrome. The worker now bounds the wait and releases session routing and source references on switch or closure. Lint, type checking, 41 tests, the production build and the Chrome smoke suite passed. Signed-in provider verification remains pending.

## Step 17 verification

- Created the local release candidate at `artifacts/AI2PDF-0.1.0.zip` from `dist`. The archive contains `manifest.json` at its root. A clean extraction matched all 76 production files and passed the isolated Chrome smoke suite. Lint, strict type checking and all 41 automated tests passed again.
- Added install and usage documentation, privacy details, the selector maintenance guide and a screenshot taken from a synthetic conversation loaded from the clean extraction. The source, packaging script and documentation are versioned. The release ZIP stays local.
