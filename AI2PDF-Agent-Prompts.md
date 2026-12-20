# AI2PDF | Step-by-step coding prompts

Build a Chrome extension for saving AI conversations and retrieving PDF attachments. Start with ChatGPT and expand once the three core workflows work.

## How to use this file

1. Open an empty project folder in Codex, Cursor or another coding agent with file access.
2. Paste prompt 01. When the agent finishes, paste 02 in the same project. Send one block at a time. If you start a new chat, tell it to read AI2PDF.md first.
3. After 02, go to chrome://extensions, enable Developer mode, click Load unpacked and select dist. After each rebuild, click Reload on the extension and refresh the test chat.
4. Run the checkpoints below. If something breaks, use the repair prompt at the end before continuing. Use synthetic notes for live tests.

| Finish through | What to try |
| --- | --- |
| 02 | Click the toolbar icon on an HTTPS page. Check that the workspace opens. |
| 07 | Ask for a DBMS explanation. Select Answers only and save as PDF. Search for a term in the saved file and verify your question is absent. |
| 08 | Try a fraction, a C++ program and a table spanning two pages. Inspect line wrapping. |
| 11 | Upload a sample PDF and ask the assistant to generate a second PDF if supported. Confirm each file appears in the correct group and that missing downloads are explained. This is the first complete Option D milestone. |
| 12–14 | Test batch handling and record which features actually work on each platform. |
| 15 | Optional study tools. Skip straight to 16 if you only want the three core PDF features. |
| 16–17 | Review QA results and install the packaged build from a clean folder. |

## Prompts

### 01 · Set the project rules

```text
Act as my senior Chrome extension engineer and teacher. Build AI2PDF in this workspace. Inspect existing files and git status first. Preserve unrelated changes. Implement only the numbered step I send. Write working code, run checks, and fix failures within scope. Do not stop at a plan. Never publish or use my private chats as test data.

Create AI2PDF.md with these standing rules, a stage checklist, commands, architectural choices, and a platform matrix with separate columns for transcript, generated PDF and uploaded PDF. Record evidence per capability as untested, fixture tested, live verified, limited or unavailable. Read and update this file every step. Record blockers honestly. A fixture does not prove live support.

A means creating a new PDF from rendered conversation content. B means obtaining an existing PDF offered by the assistant. C means retrieving an existing PDF attached by the user when the site allows it. Never reconstruct a missing original from chat text. Start with ChatGPT. Add Gemini, Claude, Perplexity, Copilot, DeepSeek and Grok incrementally.

Use TypeScript, React, Vite, Manifest V3, local CSS and npm with a lockfile. Keep core features local, without analytics, remote scripts, API keys or a server. Use only visible, user-authorized content and ordinary site controls. Never read cookies, intercept traffic, call private endpoints, guess file URLs or bypass restrictions. Treat all page data as untrusted. Do not log content or signed links.

After each step give me changed files, checks with actual outcomes, a short manual test, one concept explained in simple words, and remaining limitations. Mark unrun checks clearly. Stop before the next prompt. For this step create the project record and check the development environment only.
```

### 02 · Build a loadable Chrome extension

```text
Read AI2PDF.md. Scaffold the extension. Configure strict TypeScript, React, Vite, Chrome types, ESLint, Vitest and DOM tests. Build dist with manifest.json at its root, local icons, a bundled service worker, a standalone isolated content script and a React workspace page. No remote dependencies at runtime. Use activeTab and scripting only at first.

Clicking the toolbar action should capture the source tab ID before opening the extension workspace. Inject a minimal probe into the top frame on eligible HTTPS pages. Pass the source context to the workspace using a random session ID and a validated handshake. Keep chat data and URLs out of navigation parameters. Handle blocked pages, missing tabs and failed injection visibly. Do not rely on worker globals surviving.

Provide npm scripts for dev build, lint, typecheck, test and production build. Document Windows setup and Load unpacked. Verify all manifest references exist in dist, run checks and show how to inspect errors.
```

### 03 · Design the workspace

```text
Read AI2PDF.md. Build the workspace UI with two tabs, Conversation and PDF files. Show site name, scan status and Rescan. On desktop use a selection list and a large paper preview. On narrow screens stack them. Put the main action at the top right. Use accessible labels, keyboard controls, visible focus and readable contrast.

Create development-only synthetic examples using a DBMS question, a transaction table, an equation, C++ code, a generated notes.pdf and an uploaded syllabus.pdf. Include empty, loading, partial, unsupported, permission lost and error states. Disable unfinished actions with a reason. Keep fixtures out of production. Test keyboard selection and verify a release build cannot show sample content as real data.
```

### 04 · Connect the source tab safely

```text
Read AI2PDF.md. Define shared, validated contracts for SiteAdapter, Capture, Message, Block, Attachment, Warning and errors. Each adapter should match exact approved hosts, find conversation roots, read displayed turns, list attachment candidates and relocate a selected attachment on demand. Use opaque per-capture IDs. Keep role, order, source identity and capture time. Separate attachment origin (generated, uploaded, unknown) from action (direct, native control, unavailable). Include evidence for each classification.

Design typed messages for scan, rescan, locate and download requests. Bind them to the originating tab, document and current conversation, reject malformed or stale requests and validate sender context. Keep snapshots in workspace memory. Use session storage only if essential for small routing metadata, documenting any new permission. Support worker restart, repeated injection, navigation within a single-page app and cleanup. Test two tabs with identically named files, stale sessions and unexpected messages.
```

### 05 · Read a ChatGPT conversation

```text
Read AI2PDF.md. Implement the ChatGPT adapter for chatgpt.com. Inspect authorized public UI or sanitized representative markup where available. Prefer role attributes and semantic containers over generated classes. Centralize candidate selectors. If live markup is unavailable, label assumptions and use synthetic fixtures. Do not claim live verification.

Read the current displayed conversation branch in DOM order, including offscreen turns that are still rendered. Exclude navigation, hidden alternatives, composer, toolbars, copy buttons and duplicate wrappers. Preserve repeated identical messages from distinct turns. Flag streaming answers, unknown roles and possible missing history. Never silently claim the entire chat was captured. Allow loading older messages manually and rescanning. Show count plus first and last snippets. Test a repeated answer, a regenerated branch, a partial chat and a conversation switch.
```

### 06 · Select and edit responses

```text
Read AI2PDF.md. Convert message bodies into a safe structured block tree. Preserve paragraphs, headings, nested lists, emphasis, quotes, code whitespace, tables, citations and safe links. Render text through React and use a strict allowlist for links. Never copy raw page HTML into the preview. Strip event handlers and refuse executable URLs. Do not include private attachment links in the transcript.

Add All loaded, Answers only, individual checkboxes, range selection, Clear and Export this answer. Selection must retain conversation order. Unknown roles must not enter Answers only silently. Let me edit the title and hide individual blocks without modifying the original site. Add undo and reset. Test hostile markup, nested lists, repeated text, no selection and rescan after edits.
```

### 07 · Save a searchable PDF

```text
Read AI2PDF.md. Deliver the first usable A export. Build a dedicated print view from the same selected block model as preview. Use print CSS and window.print() from the workspace. Label it Print / Save as PDF. Explain how to choose Save as PDF in Chrome. Never report a saved file merely because the dialog closed.

Offer A4 and Letter, margin presets, font size, light and dark preview, a print-friendly white default, optional role labels, date and title. Suggest a filesystem-safe filename. Hide every extension control from print. Keep headings with following text where practical, repeat table headers, wrap long code and split oversized blocks gracefully. Add page numbers where supported and document browser header settings. Wait for fonts and images. Generate a test PDF through Chromium automation if available, extract its text and inspect first, middle and last pages. Verify omitted prompts are absent and text can be searched.
```

### 08 · Preserve equations, code and images

```text
Read AI2PDF.md. Improve STEM notes. Prefer the original TeX annotation where available, render once using locally bundled KaTeX with trust disabled and bounded expansion, and fall back to readable source for unsupported expressions. Avoid duplicate accessibility and visual layers in extraction. Add local syntax highlighting for common languages, with plain text fallback. Preserve indentation and Unicode.

Include already accessible images only when the user enables them. Use bounded safe raster formats, size limits, alt text and clear placeholders for unavailable images. Avoid remote refetches, active SVG and hidden trackers. Release temporary resources. Test a fraction, a matrix, a long equation, C++ templates, Hindi text, a wide table and an inaccessible diagram. Check screen and printed output. Document font or layout limitations.
```

### 09 · Detect existing PDFs

```text
Read AI2PDF.md. Implement read-only PDF discovery in the ChatGPT adapter. Look for visible file cards, accessible labels, filename text, download attributes, PDF MIME hints and explicit native file controls inside turns. Distinguish an attachment from ordinary text mentioning report.pdf and from a third-party citation. Treat signed links without extensions as candidates only with corroborating UI evidence.

Classify generated files from assistant file cards and uploads from user attachment cards. Keep uncertain items separate. Never assume every assistant hyperlink is a generated PDF. Display filename, origin, message snippet, size if exposed, evidence and available action. Deduplicate nested controls for one file, never by filename alone. No downloads or network calls during scanning. Test matching names, missing extensions, a cited paper, hidden cards, disabled controls and ambiguous provenance.
```

### 10 · Download assistant-generated PDFs

```text
Read AI2PDF.md. Implement B for generated PDFs. For each item provide Locate in chat, and either Download original, Use site download or an explicit unavailable reason. Recheck source tab, conversation, turn and file identity immediately before acting. Resolve the current link in the source page. Never reuse stale signed links or pass arbitrary URLs from the UI to the worker.

Prefer the site's ordinary download control. If it requires a trusted click, focus the source tab, scroll to and highlight the exact control and let the user click it. For verified direct HTTPS download candidates use a narrow adapter allowlist and explicit user action. If chrome.downloads is needed, request downloads as an optional permission on demand, handle refusal and track only initiated download IDs. Never auto-open files. Defer blob, sandbox and transient links to the source UI. Distinguish handoff, started, completed, cancelled and failed. Flag unexpected MIME or login responses when observable. Do not claim byte verification without evidence.

Test direct, button-only, expired, permission denied, interrupted and removed files. For a controlled fixture compare saved bytes with the source PDF. Ensure one action cannot trigger duplicate downloads.
```

### 11 · Retrieve uploaded originals

```text
Read AI2PDF.md. Implement C for user uploads using the shared action resolver. Show uploaded PDF cards even when the original is unavailable. Offer retrieval only when the site exposes an authorized route to the original. If only a preview exists, label it Open preview. If only a filename exists, show “The site shows this filename but offers no download. Check your original file or Downloads folder.” Do not turn an extracted text preview into a fake original.

Test with a harmless two-page PDF containing a unique phrase. Cover downloadable, preview-only, filename-only, expired and removed uploads. Include a generated file with the same name and check that each action targets the right turn. Compare bytes where available. Record results independently from B.
```

### 12 · Manage multiple downloads

```text
Read AI2PDF.md. Add filters for generated, uploaded, unknown and available files. Add explicit multi-selection and a confirmation summary listing names, origins and count. Queue only supported direct downloads sequentially. Leave native-only items as a guided checklist. Do not silently skip unavailable files. Show per-item status, retry after revalidation and Stop remaining. Avoid overwrites, path traversal, Windows reserved names and double extensions. Do not rename unexpected HTML to PDF.

Test one success, one cancellation, one expired link and one manual item in a single batch. Verify stopping prevents further starts, restarting the worker does not duplicate downloads, and simultaneous tabs cannot cross-target. Keep single-file actions usable without batch permissions.
```

### 13 · Add Gemini and Claude

```text
Read AI2PDF.md. Add Gemini and Claude adapters one at a time. Verify current hostnames and available markup before claiming support. Reuse the shared schema, renderer and file resolver. Keep all selectors, origin rules and allowed direct-download destinations site-specific. Handle artifact panels separately from assistant text. Treat a displayed document as an existing PDF only when the site provides PDF evidence.

For each provider create sanitized or synthetic fixtures and run A, B and C independently, including a missing capability. Update the matrix with evidence and limitations. Rerun ChatGPT regressions before going to the second provider. Do not modify unrelated adapters to make a fixture pass.
```

### 14 · Expand coverage and add a fallback

```text
Read AI2PDF.md. Repeat the adapter process for Perplexity, Microsoft Copilot, DeepSeek and Grok. Work through one provider at a time with separate tests and matrix entries. Distinguish search citations, source previews, code artifacts and genuine attachments. Mark incomplete adapters experimental.

For unknown HTTPS sites offer an explicit selected-text export after the user invokes the extension. Preview exactly the selected text, label roles unknown and disable unsupported attachment actions. If there is no selection, show instructions to select the desired answer and invoke again. Never scrape the full page by default. Verify lookalike domains cannot activate known adapters.
```

### 15 · Combine study notes and export other formats

```text
Read AI2PDF.md. Add optional study tools after A, B and C work. Implement a local collection of selected conversations with reorder, remove, section titles, heading-based contents and combined print export. Require a new toolbar invocation for each source and explicit Add to collection. Use a single open workspace with separate capture identities. Keep the collection in memory and warn that closing it clears drafts. Exclude original attachment URLs. Test two conversations with overlapping message IDs.

Add Markdown export from the structured blocks, then real DOCX export with a bundled library. Preserve headings, lists, code and tables. Clearly label unsupported math and image fallbacks. Add a manual trim option for introductory text with undo. Keep AI rewriting out of the default build. Verify Markdown fences and open the DOCX in a compatible reader if available.
```

### 16 · Test the complete extension

```text
Read AI2PDF.md. Perform reliability, privacy and accessibility checks. Run lint, typecheck, unit tests, build and extension-level tests in an isolated Chromium profile using synthetic pages. Exercise the actual production bundle wherever possible. Keep test host overrides outside the release build. Test 200 turns, long code, large images, no results, navigation during scan, worker shutdown, access revoked, repeated actions, keyboard-only operation and zoom at 200 percent.

Inspect the built manifest, dependencies, bundled code, storage and network activity. Remove unnecessary permissions, debug logs and remote execution. Confirm no background scanning or transcript uploads. Check that stale content and temporary resources are cleared. Report measured timings, test failures, fixes and unverified live cases in QA.md. Never replace a failed integration test with a mock and call it passed.
```

### 17 · Package and document the release

```text
Read AI2PDF.md and QA.md. Produce a release candidate. Fix outstanding reproducible blockers, run all checks again and package only the production dist contents with manifest.json at ZIP root. Verify the ZIP by extracting into a clean directory and checking all entry points. Load the clean build if the environment permits. Do not publish.

Write README.md with Windows installation, developer commands, usage for A/B/C, permission explanations, screenshots from synthetic data if available, platform matrix, limitations, troubleshooting and a short demo. Write PRIVACY.md describing actual data handling, site requests made on download, temporary state and saved files. Include a selector maintenance guide and a checklist for testing future site changes. Return exact paths to dist, the ZIP, docs and QA report. Clearly distinguish tested behavior from work requiring a signed-in live check.
```

## Repair prompt

```text
Read AI2PDF.md. Stay on the current step. Reproduce the failure below, identify its cause, write a regression test where practical, make the smallest reliable fix and rerun the affected tests plus the production build. Preserve all working features and permission limits. If live access is missing, tell me exactly what sanitized observation would resolve the uncertainty. Do not ask for credentials, signed links or private chat HTML.

Step number and site —
What I clicked —
Expected result —
Actual result or sanitized error —
```

## Chrome implementation references

- [Temporary access to the active tab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab)
- [Script injection](https://developer.chrome.com/docs/extensions/reference/api/scripting)
- [Session storage](https://developer.chrome.com/docs/extensions/reference/api/storage)
- [Download permissions and events](https://developer.chrome.com/docs/extensions/reference/api/downloads)

