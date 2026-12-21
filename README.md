# companion-module-blproduction-pdflive

Bitfocus Companion module for [PDF Live](https://gitlab.com/bl-production/pdf-live),
a PDF viewer that keeps several iPads and browsers on the same page. See
[HELP.md](companion/HELP.md) for what the module does and how to set it up.

## Development

Requirements: Node.js 26 (the module runs on Companion's `node26` runtime) and
Yarn 4 through Corepack.

```sh
corepack enable
yarn install
yarn build
yarn test
yarn lint
yarn package
```

- `yarn test` builds the module and runs the protocol tests in `test/` with
  Node's test runner.
- `yarn package` writes `blproduction-pdflive-<version>.tgz`, which can be
  imported into Companion.
- For local development, add the parent folder of this module to Companion's
  developer modules path.

## How it talks to PDF Live

- Commands go over HTTP: `/next`, `/prev`, `/page/:num`, `/load/:file`,
  `/files`, `POST /upload` (multipart field `pdf`, `?overwrite=1` to replace),
  `DELETE /delete/:file`, each with `?session=<name>`.
- The page, PDF and page count come from PDF Live's WebSocket at the server
  root, which is the source of truth for variables and feedbacks.
- Upload and delete send the admin PIN in the `X-PDF-Live-Pin` header when one
  is configured. It is stored in Companion's secrets.

## Releasing

Set the version in `package.json`, tag it as `vX.Y.Z`, push the tag, then submit
the tag in the [Bitfocus Developer Portal](https://developer.bitfocus.io) under
**My Connections → Submit Version**.

## License

MIT, see [LICENSE](LICENSE).
