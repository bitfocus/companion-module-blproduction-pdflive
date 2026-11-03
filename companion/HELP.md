## PDF Live

[PDF Live](https://gitlab.com/bl-production/pdf-live) shows a PDF, such as sheet
music or a script, on several iPads or browsers and keeps them on the same page.
This module turns pages, loads and uploads PDFs and shows the current page on
your buttons.

PDF Live runs as a Mac app (download the DMG from
[releases](https://gitlab.com/bl-production/pdf-live/-/tree/main/releases)) or
with Node.js. Its window shows the address the iPads open.

### Configuration

- **Server host** and **Server port**: the computer running PDF Live, e.g.
  `192.168.0.25` and `3000`. Use `localhost` when Companion runs on the same
  computer.
- **Protocol**: HTTP, or HTTPS if PDF Live is behind a TLS proxy.
- **Initial session name**: `default`, or the exact name of a session created
  in the viewer menu. Devices in the same session show the same page.
- **Admin PIN**: only needed if an admin PIN is set in the PDF Live app. It is
  used for uploading and deleting PDFs.

### Actions

- **Next page**, **Previous page** and **Go to page**
- **Load PDF** and **Delete PDF**, chosen from the PDFs on the server
- **Refresh PDF list**, after PDFs were added elsewhere
- **Upload PDF** from a path on the computer running Companion (not the device
  you are using the web interface on). Turn on **Replace existing PDF** to
  overwrite a PDF of the same name.
- **Change session**, by name or from a variable

### Feedbacks

- Connection is established
- Current PDF matches, Current page matches
- On the first page, On the last page (for example to dim previous and next)

### Variables

| Variable           | Content                                  |
| ------------------ | ---------------------------------------- |
| `connection_state` | Connected or disconnected                |
| `current_page`     | The page shown                           |
| `page_count`       | Number of pages, once a viewer opened it |
| `page_position`    | Page and count, e.g. `3 / 12`            |
| `current_pdf`      | File name of the PDF                     |
| `current_title`    | File name without `.pdf`                 |
| `current_session`  | Name of the session                      |

### Presets

Navigation buttons that dim on the first and last page, display buttons for the
page, PDF and session, and buttons to change the session.
