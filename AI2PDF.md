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
- [ ] 02 · Scaffold a loadable Chrome extension and toolbar-to-workspace flow.
- [ ] 03 · Design the workspace and development-only synthetic examples.
- [ ] 04 · Connect the source tab through validated contracts.
- [ ] 05 · Capture the displayed ChatGPT conversation branch.
- [ ] 06 · Select responses and edit the export draft.
- [ ] 07 · Save a searchable conversation PDF.
- [ ] 08 · Preserve equations, code and opt-in images.
- [ ] 09 · Discover existing PDFs and classify attachment origin.
- [ ] 10 · Download assistant-generated originals where available.
- [ ] 11 · Retrieve uploaded originals where available and verify A, B and C independently.
- [ ] 12 · Manage multiple downloads.
- [ ] 13 · Add Gemini and Claude one at a time.
- [ ] 14 · Add Perplexity, Microsoft Copilot, DeepSeek and Grok plus selected-text fallback.
- [ ] 15 · Optionally combine study notes and export Markdown and DOCX.
- [ ] 16 · Run production-bundle QA and document results in `QA.md`.
- [ ] 17 · Verify a clean release ZIP and write installation and privacy documentation.

## Platform matrix

Evidence states are **untested**, **fixture tested**, **live verified**, **limited** and **unavailable**. Add a check or observation for each status change. For limited or unavailable capabilities, record the specific constraint and whether it was observed in a fixture or live.

| Platform | A · Transcript | B · Generated PDF | C · Uploaded PDF |
| --- | --- | --- | --- |
| ChatGPT | Untested | Untested | Untested |
| Gemini | Untested | Untested | Untested |
| Claude | Untested | Untested | Untested |
| Perplexity | Untested | Untested | Untested |
| Microsoft Copilot | Untested | Untested | Untested |
| DeepSeek | Untested | Untested | Untested |
| Grok | Untested | Untested | Untested |

## Development commands

Run these environment checks from the repository in Windows PowerShell.

```powershell
Set-Location 'D:\FUN PROJECTS\ChatFolio'
git status --short --branch
node --version
npm.cmd --version
git --version
```

Step 02 will define npm scripts and create the lockfile. Planned commands are `npm.cmd ci`, `npm.cmd run dev`, `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd test` and `npm.cmd run build`. After the first build, open `chrome://extensions`, enable Developer mode and load `dist` as an unpacked extension.

## Step 01 verification

- Confirmed the ChatFolio folder is its own Git repository and `main` tracks `origin/main` on GitHub. The prompt file was already untracked before Step 01.
- Verified Node.js `22.20.0`, npm `10.9.3` and Git `2.51.1.windows.1`. Found Chrome `159.0.8154.110` through its Windows application registration.
- Build, lint, typecheck, tests and unpacked loading are pending the Step 02 scaffold. No platform capability has been verified. No Step 01 blockers were found.
