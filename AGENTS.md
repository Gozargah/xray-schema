## Scope

These instructions apply to the **library** project only (root package) and its schema/docs under `src/**`.

Do **not** apply these rules to the example or playground projects under `example/` and `playground/`.

## Library Documentation Rules

### Source of Truth (1:1 with official docs)

- Content in markdown fragments must match the official Project X documentation **1:1 in meaning and ordering**.
- Keep all defaults, ranges, warnings, tips, limitations, lists, and tables that appear in the official doc.
- Only adapt for Monaco rendering (plain markdown). Do not invent or omit content.
- Strip VuePress-only UI or navigation elements. Do not include JSON/config examples or fenced config blocks; non-config examples (for example a shell command) may stay only when they are part of the field description.
- Never add a protocol, transport, or feature name to a fragment unless that page's text at the target commit contains it.

### Links (Monaco-safe)

- Convert relative Xray documentation links to absolute `https://xtls.github.io/...` links.
- Keep external absolute links that already exist in the official text (RFCs, GitHub, Wikipedia, etc.) unchanged.
- Never invent a link. Use Markdown links, not bare URLs.

### Documentation Footer

When an object has a dedicated official documentation page, append this at the **end** of the object-level markdown, after a blank line:

```
[Documentation ↗](https://xtls.github.io/en/config/....html)
```

Examples: protocol inbounds/outbounds, transport methods, or any object with its own page. Field fragments, shared fragments, and anchor-only sections do not get the footer.

### Headings & Blocks

- Convert VuePress `::: danger`, `::: warning`, `::: tip`, and `::: note` blocks to `### DANGER`, `### WARNING`, `### TIP`, and `### NOTE`. If the block has a title, keep it as the first body line.
- Convert `::: details TITLE` to `### TITLE` and keep the body. Never leave the title as a bare paragraph.
- Do not include JSON/config examples or fenced config blocks in markdown fragments.
- Do not wrap prose sentences in headings; headings should be short section titles.
- Do not use `<br>`; use paragraphs or list items.

### Placement & Imports

- Store markdown fragments next to the schema that owns the field under `src/schema/**`.
- Use `<fieldName>.md` for a field and `<objectName>.md` for an object-level doc.
- Use one file per field (for `markdownDescription`) plus object-level docs (for the parent object/schema).
- Import with `?raw` and attach to `markdownDescription` on the corresponding Zod node. Every `.md` must be imported; no orphan files.
- Follow the folder's existing description convention. If a folder keeps descriptions as inline template strings and has no `.md`, keep that convention; do not create a parallel `.md` tree.
- Use one canonical location per description. If the parent already imports `<owner>/<setting>Settings.md`, update that file; if it imports `<parent>/<setting>SettingsField.md`, update that one. Do not create the other, and never create both.
- Shared field docs are allowed only when a shared file is already imported (for example `src/schema/transport/methodField.md`). Do not invent a new shared file.

### Prompt Pattern (Human Protocol Doc Requests)

Use this request format for human-authored protocol doc integration requests. The scheduled `Sync Xray Docs` workflow has its own prompt at `.github/prompts/sync-xray-docs.md`.

```
Integrate the Xray <protocol> inbound/outbound docs into <path>. Follow library documentation rules: one .md per field, no JSON examples, absolute links only, add documentation footer, and attach each file via markdownDescription with ?raw imports.
```

## Scheduled Docs Sync

The daily `Sync Xray Docs` workflow is scoped to schema/docs only. It may write `src/schema/**` (`.ts`, `.md`, existing snippets), `src/schema.ts` only to register a new root-level key or root object, and `.github/xray-last-commit`. It must not touch `src/link/**`, `test/**`, build config, generated artifacts, or other docs. Existing orphan fragments are out of scope: do not delete or import them in a sync. Its full rules and output format live in `.github/prompts/sync-xray-docs.md`.

## Link Port (v2rayNG)

`src/link/**` is a TypeScript port of v2rayNG's link formatters
(`V2rayNG/app/src/main/java/com/v2ray/ang/fmt/*.kt`) and the helpers they use.

- Port **wire behavior only**: query parameter names and aliases, defaults, fallbacks,
  Base64 variants, URI encoding, protocol dispatch, and the Xray fields those parameters
  map to.
- Do **not** port v2rayNG's `ProfileItem` API semantics. `parse*` throws on invalid input
  and returns a typed Xray outbound; `generate*` accepts a typed Xray inbound.
- `src/link/linkMap.ts` is the single mapping table. Add params/transforms there instead
  of branching inside protocol parsers.
- Every behavior change needs a regression test under `test/links/`.
- The source map and porting contract live in `.github/v2rayng-port.md`.
- `.github/v2rayng-last-commit` records the last v2rayNG commit the port was audited
  against. The `Sync v2rayNG Links` workflow advances it and opens a PR when upstream
  link behavior changes. Its full rules and output format live in
  `.github/prompts/sync-v2rayng.md`.

## Library Status

- `src/schema.ts` is the main config schema entrypoint with protocol-aware inbound validation.
- `src/index.ts` exposes the public API:
  - `validateXrayConfig`
  - `validateInbound`
  - `linkToInboundJson`
  - `inboundJsonToLink`
- Link handling supports two modes:
  - `strict-doc`: documented-safe behavior only, with `Documentation does not mention` for unsupported cases.
  - `best-effort`: pragmatic compatibility for common VMess/SS style links.
- The link parser/generator also builds as a WASI WebAssembly reactor as part of `pnpm build` (or standalone with `pnpm wasm`) from `src/link/wasm/entry.ts` and `src/link/wasm/profile.json`, optimized with `wasm-opt`. It exports JSON-in/JSON-out `xray_link_parse` and `xray_link_generate` and is published as `@gozargah/xray-schema/link.wasm`; see `src/link/wasm/README.md` and the Go/wazero example in `examples/go-link-wasm`.
- Tests live in `test/schema.test.ts` and `test/links/*.test.ts`; `test/schema.test.ts` imports the built `dist`, so run `pnpm build` before `pnpm vitest run`.
- `test/schema.test.ts` also needs the `test/Xray-examples` submodule; check it out before running the full suite.
- Verification status: `pnpm test` passes when the submodule is checked out and a build has been run.
