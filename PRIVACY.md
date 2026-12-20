# AI2PDF privacy

AI2PDF processes the visible conversation in Chrome after you invoke the extension on a source tab. It reads the displayed turn structure and available file controls. If you use the fallback on an unfamiliar HTTPS page, the extension reads only the text you explicitly ask it to preview. If you enable accessible images, it attempts to copy already loaded raster pixels without refetching images.

The extension has no analytics, account, backend or API keys. Conversation snapshots, edits and study collections stay in workspace memory. Extension-local IndexedDB stores short-lived routing records such as session, tab and document IDs, and any Chrome download IDs initiated by AI2PDF. Routing records expire after one hour. Workspace closure or a source switch removes the corresponding route, and later toolbar invocations remove expired records. Conversation text, attachment URLs and saved file contents are excluded from these records.

Printing uses Chrome's print dialog. Markdown and DOCX export create local downloads. Files already saved remain in the folder you chose or Chrome's Downloads folder. Closing the workspace clears its in-memory drafts and study collection.

Using a site's download or preview control sends requests under the site's normal browser workflow. For an eligible direct download, Chrome requests the current link offered by the site after you authorize the optional downloads permission. Chrome handles redirects, authentication and local filenames through its download manager. AI2PDF tracks only download IDs it initiated and does not open downloaded files automatically.

The required permissions are `activeTab` for temporary source-tab access and `scripting` to run the reader after invocation. `downloads` is optional for direct downloads. The extension declares no standing host permissions. It does not read browser cookies or make background conversation scans.
