# ChatFolio

AI2PDF is a Chrome extension for exporting AI conversations and retrieving existing PDF attachments. The current build opens a workspace and checks access to the tab where you invoked it. See [AI2PDF.md](AI2PDF.md) for the project checklist and platform status.

## Windows setup

Install Node.js 20.19+ on the 20.x line or Node.js 22.12+, and Chrome 116 or later. From PowerShell in the ChatFolio directory, run the following commands.

```powershell
npm.cmd ci
npm.cmd run build
```

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select the project's `dist` folder.
3. Open a regular HTTPS page such as `https://example.com` and click **AI2PDF** in Chrome's Extensions menu. You can pin AI2PDF for quicker access. The workspace should say **Connected to the source tab**.
4. After rebuilding, click **Reload** on the AI2PDF extension card, refresh the source page, and invoke AI2PDF again.

Run `npm.cmd run dev` for an unpacked build that rebuilds as files change. Chrome still requires a manual extension reload. Open AI2PDF and choose **Open sample workspace** to try synthetic messages and PDF cards. Use **Scenario** to switch between the available scan states. From the **Conversation** tab, press Right Arrow to reach **PDF files**. Use Tab to reach the message checkboxes or file choices. Run `npm.cmd run build` to restore the production version without sample data.

Run `npm.cmd run lint`, `npm.cmd run typecheck` and `npm.cmd test` for code checks.

## Save a conversation PDF

Open AI2PDF from a ChatGPT conversation, select messages or use **Answers only**, and open **Print / Save as PDF**. In Chrome's dialog choose **Save as PDF** as the destination. Under **More settings**, turn off Chrome's **Headers and footers** if you only want the page numbers added by the extension on Chrome 131 and later. Review print preview before choosing **Save**. [Chrome print margins and page numbers](https://developer.chrome.com/blog/print-margins)

If Chrome reports an extension error, open **Errors** on the AI2PDF card in `chrome://extensions`. To inspect worker errors, click **service worker** on the same card. For workspace errors, open DevTools in the AI2PDF tab and check **Console**. Close the worker inspector when checking normal worker shutdown.
