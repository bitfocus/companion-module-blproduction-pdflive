# PDF Live Companion Module

An independently buildable Bitfocus Companion module for controlling a running
PDF Live server. It uses the official `@companion-module/base` SDK and does not
change the PDF Live server or viewer.

## Build and Test

Requirements: Node.js 22.20 or newer in the 22.x line and npm, matching the
current Companion module template/runtime.

```sh
npm install
npm run build
npm test
npm run package
```

`npm run package` creates a Companion-installable module package. For local
development, add this module directory to Companion's developer modules path.

## Configuration

Set the server host and port. Defaults are `localhost` and `3000`. Choose HTTP
or HTTPS to match the server endpoint; the module uses the corresponding `ws:`
or `wss:` root WebSocket URL. Set the initial session name to `default` or the
exact name shown in the viewer. HTTPS requires a server or proxy configured for
TLS. If an admin PIN is set in the PDF Live desktop app, enter it as **Admin PIN**;
it is only needed for uploading and deleting PDFs and is kept in Companion's
secrets store.

## Actions

- Next page and Previous page
- Go to page, with positive-integer validation
- Load PDF and Delete PDF, using dropdowns populated from `/files`
- Refresh PDF list, which fetches `/files` and refreshes the load/delete choices
- Upload PDF, using a local path on the machine running Companion; turn on
  **Replace existing PDF** to overwrite a PDF of the same name
- Change session, using a session name or a Companion variable

The upload path is read by Companion itself. A path on the operator's computer
or phone is not accessible unless that file is also present on the Companion
machine. Uploads are sent as multipart form data in the `pdf` field.

## Feedbacks and Variables

Feedbacks indicate whether the WebSocket is connected, whether the current PDF
matches a configured filename, whether the current page matches a configured
page number, and whether the first or last page is shown (to dim the previous or
next button).

Variables are `connection_state`, `current_page`, `page_count`, `page_position`
(e.g. `3 / 12`), `current_pdf`, `current_title` (the file name without `.pdf`)
and `current_session`. The module uses WebSocket messages as the source of
truth; the page count is known once a viewer has opened the PDF.

The preset library includes display-only buttons for the live page position,
currently loaded PDF, and active session, alongside navigation buttons that dim
on the first and last page and session change controls.
