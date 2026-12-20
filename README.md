# ChatFolio · AI2PDF

AI2PDF is a local Chrome extension for saving selected AI conversation messages as searchable PDFs and retrieving existing PDF attachments where the source site offers them.

![AI2PDF workspace showing a synthetic database transaction explanation](docs/screenshots/workspace.png)

## Install on Windows

1. Use Chrome 116 or later. Extract the release ZIP into a folder you plan to keep. If you build from source, use the generated `dist` folder instead.
2. Open `chrome://extensions`, turn on **Developer mode**, then choose **Load unpacked**.
3. Select the folder that directly contains `manifest.json`. Open a chat and click **AI2PDF** in the Extensions menu. Pinning it makes the toolbar action easier to reach.

## Try the three PDF workflows

| Workflow | How to use it |
| --- | --- |
| A · Save a conversation | Open AI2PDF from the source chat. Choose **Answers only** or check individual turns, edit the preview, then choose **Print / Save as PDF**. Select **Save as PDF** in Chrome. |
| B · Get a generated PDF | In **PDF files**, select an assistant-generated card. **Use site download** locates a native control for you to click. **Download original** is available for eligible direct links. |
| C · Retrieve an uploaded original | In **PDF files**, select a user-uploaded card. Use the available download action. Choose **Open preview** when the site provides a preview only. A filename-only card explains where to look for the original. |

For a quick demo, ask ChatGPT a synthetic question about database transactions. Open AI2PDF, choose **Answers only**, and confirm the question disappears from the preview. Save the result as PDF and search the file for a word in the answer. If the conversation offers an original attachment, check its origin and available action in **PDF files**.

On unfamiliar HTTPS pages, select the desired text before invoking the extension, then choose **Preview selected text**. Use **Add to collection** to keep chosen sections in the open workspace, and use the toolbar on each additional source. Closing or reloading the workspace clears the collection. Markdown and DOCX export use the same selected blocks. Math and images have readable fallbacks in those formats.

## Platform coverage

Every listed provider has synthetic fixture coverage. Signed-in behavior and live transfers still need verification. More details are in the [platform matrix](AI2PDF.md#platform-matrix) and [QA report](QA.md).

| Platform | Conversation PDF | Generated PDF | Uploaded PDF |
| --- | --- | --- | --- |
| ChatGPT | Searchable PDF verified in Chrome fixtures | Native transfer verified byte for byte in a fixture. Direct flow tested with simulated Chrome API responses. | Native transfer verified byte for byte in a fixture. Preview-only and filename-only states verified. |
| Gemini, Claude | Searchable PDFs verified in Chrome fixtures | Fixture-tested native handoff | Fixture-tested native handoff |
| Perplexity, Copilot, DeepSeek, Grok | Experimental. Conversation capture fixture-tested. | Experimental. Native handoff fixture-tested. | Experimental. Native handoff fixture-tested. |
| Other HTTPS sites | Explicit selected-text preview | Unavailable | Unavailable |

Only displayed turns are captured. Load older messages in the source tab and click **Rescan** if needed. Separate artifact panels and Copilot content inside closed shadow roots remain outside coverage. Images are off by default. Chrome 131 or later can add CSS page numbers. Turn off Chrome's **Headers and footers** in the print dialog if you only want the extension's page numbers. [Chrome print margin support](https://developer.chrome.com/blog/print-margins)

## Permissions and troubleshooting

- `activeTab` grants temporary access after you invoke the toolbar action. `scripting` runs the reader in the selected page's top frame. The optional `downloads` permission is requested for eligible direct downloads. See [PRIVACY.md](PRIVACY.md).
- If access was lost, reopen AI2PDF from the original tab. Chrome-managed pages and some restricted HTTPS pages reject injection.
- If a PDF link has expired or disappeared, load the current conversation and rescan. Use the site's normal file controls where available.
- After a rebuild, reload AI2PDF at `chrome://extensions` and invoke it again on a refreshed source tab. Use **Errors** or **service worker** on the extension card for worker diagnostics. Use DevTools **Console** in the workspace for UI diagnostics.

## Develop and package

Install Node.js 20.19+ on the 20.x line or Node.js 22.12+. Run these commands from the repository in PowerShell.

```powershell
npm.cmd ci
npm.cmd run dev
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run test:chrome
npm.cmd run package -- -TestChrome
```

`dev` watches the build and provides **Open sample workspace**. Stop the watcher before running a release build. `package` generates a local ZIP under `artifacts`, extracts it to a clean folder, and compares every extracted file with `dist`. `-TestChrome` runs the production smoke suite on that clean folder. Set `AI2PDF_CHROME` to the executable path if Chrome is installed outside its standard location.

See the [selector maintenance guide](docs/SELECTORS.md) for adapter updates.
