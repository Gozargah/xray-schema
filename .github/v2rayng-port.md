# v2rayNG link port

`src/link/**` reimplements the sharing-link parsers and generators of
[v2rayNG](https://github.com/2dust/v2rayNG). This file is the source map and the
porting contract used by maintainers and by the
[`Sync v2rayNG Links`](workflows/sync-with-v2rayng.yml) workflow.

The last audited upstream commit is stored in
[`v2rayng-last-commit`](v2rayng-last-commit). The workflow runs daily, compares
that commit with `2dust/v2rayNG@master`, and opens a pull request when a tracked
source file changed upstream.

The initial baseline is `eb56b2e` (the v2rayNG snapshot at the time the link
module was ported), so the first run is a catch-up from that commit. Run the
workflow manually with **full audit** to compare every in-scope file instead of
a commit range. A scheduled range with more than 30 in-scope files fails closed
and asks for a manual catch-up; already-ported behavior must be marked `[no-op]`,
not re-ported.

## Source map

| v2rayNG (`master`)                                                    | This library                                                                  | Notes                                                              |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `V2rayNG/app/src/main/java/com/v2ray/ang/fmt/FmtBase.kt`              | `src/link/base.ts`, `src/link/streamSettings.ts`, `src/link/protocolUtils.ts` | Query parsing/encoding, URI assembly, stream-settings mapping      |
| `.../fmt/VlessFmt.kt`                                                 | `src/link/vless.ts`, `protocolMap.vless` in `src/link/linkMap.ts`             |                                                                    |
| `.../fmt/VmessFmt.kt`                                                 | `src/link/vmess.ts`                                                           | Legacy Base64 JSON and standard URI formats                        |
| `.../fmt/TrojanFmt.kt`                                                | `src/link/trojan.ts`, `protocolMap.trojan`                                    |                                                                    |
| `.../fmt/ShadowsocksFmt.kt`                                           | `src/link/shadowsocks.ts`, `protocolMap.shadowsocks`                          | SIP002 and legacy formats                                          |
| `.../fmt/SocksFmt.kt`                                                 | `src/link/socks.ts`, `protocolMap.socks`                                      |                                                                    |
| `.../fmt/WireguardFmt.kt`                                             | `src/link/wireguard.ts`, `protocolMap.wireguard`                              | URI form only                                                      |
| `.../fmt/Hysteria2Fmt.kt`                                             | `src/link/hysteria2.ts`, `protocolMap.hysteria2`                              |                                                                    |
| `.../fmt/MasqueFmt.kt`                                                | `src/link/masque.ts`, `protocolMap.masque`, `transportMap.masque`             | `masque://` parse/generate; WARP keys map to `masqueSettings.warp` |
| `.../fmt/V2rayNFmt.kt`                                                | not ported                                                                    | `v2rayn://` subscription-group format                              |
| `.../fmt/CustomFmt.kt`, `.../fmt/CustomOutboundFmt.kt`                | not ported                                                                    | Raw JSON config import                                             |
| `.../util/Utils.kt`                                                   | `src/link/base.ts`                                                            | Only the Base64/URI/IPv6 helpers used by the formatters            |
| `.../util/HttpUtil.kt`                                                | `src/link/base.ts`                                                            | `toIdnDomain` equivalent                                           |
| `.../dto/entities/ProfileItem.kt`                                     | field semantics only                                                          | v2rayNG's UI/storage model; this library targets an Xray outbound  |
| `.../dto/VmessQRCode.kt`                                              | `src/link/vmess.ts`                                                           | Legacy VMess JSON payload                                          |
| `.../dto/V2rayConfig.kt`                                              | `src/schema/outbounds/**`                                                     |                                                                    |
| `.../enums/NetworkType.kt`, `.../enums/EConfigType.kt`                | `transportMap`, `parseLink.ts`, `generateLink.ts`                             | Network aliases and scheme dispatch                                |
| `.../AppConfig.kt` (scheme constants)                                 | `src/link/parseLink.ts`, `src/link/generateLink.ts`                           | `vmess://`, `vless://`, `hy2://`, …                                |
| `.../handler/AngConfigManager.kt` (`configFmtParsers`, `parseConfig`) | `parseLink.ts`, `generateLink.ts`                                             | Dispatch only; storage/UI logic is out of scope                    |
| `.../core/CoreOutboundBuilder.kt`                                     | `src/link/linkMap.ts`, `src/link/streamSettings.ts`                           | JSON paths for transport/security settings                         |
| `V2rayNG/app/src/test/java/com/v2ray/ang/fmt/*`                       | `test/links/*.test.ts`                                                        | Port applicable JUnit vectors when upstream changes them           |

## Porting contract

The source map below is descriptive, not a scope gate. If upstream adds a link
protocol that Xray supports, the sync adds it and updates this table; a “not
ported” row is not a permanent exclusion.

Port **wire behavior**, not Kotlin structure:

- Query parameter names and aliases (`insecure` / `allowInsecure` / `allow_insecure`, `pinSHA256` / `pcs`, …)
- Defaults and fallbacks (network defaults, default ports, SNI fallback, forced TLS/alpn values)
- Encoding rules (standard vs URL-safe Base64, padding, percent-encoding, IPv6 brackets)
- Protocol/scheme dispatch and alias schemes (`hy2://` → `hysteria2://`, …)
- The Xray outbound/inbound fields those parameters feed, including nested `streamSettings`

Do **not** port v2rayNG's API or UI semantics:

- `ProfileItem` fields, storage, subscription handling, routing, and Android-only code stay out.
- `parse*` in this library throws on invalid input and returns a typed Xray outbound; it does not return `null` like v2rayNG.
- `generate*` takes a typed Xray inbound, not a `ProfileItem`.
- `V2rayNFmt`, `CustomFmt`, `CustomOutboundFmt`, and the WireGuard `.conf` importer are out of scope.

Keep the local architecture:

- `src/link/linkMap.ts` is the single mapping table. Add params/transforms there; do not scatter protocol-specific branches through the parsers.
- `src/link/streamSettings.ts` interprets the table; `src/link/protocolUtils.ts` handles shared parse/serialize flow.
- If a new v2rayNG field has no matching field in the Xray schema, do not invent one. List it as unsupported in the pull request.

Every behavioral change needs a regression test under `test/links/<protocol>.test.ts`. When upstream adds or changes a test vector, port the assertion (not the Kotlin test code).

## When upstream changes

The workflow passes the changed-file list and a diff, plus a checkout of upstream
at the target commit. In audit mode (no tracked commit, forced dispatch, or a
tracking commit that no longer exists) it passes every file in scope instead of
a diff. The agent's full instructions live in
[`prompts/sync-v2rayng.md`](prompts/sync-v2rayng.md).

A change is only relevant if it affects a link format this library implements.
Comment-only, formatting, storage, UI, and Android-platform changes are skipped:
the agent advances `.github/v2rayng-last-commit` in a tracker-only commit.

## Manual audit

To force a full audit, run the `Sync v2rayNG Links` workflow from the Actions tab
with **full audit** enabled. To reproduce locally:

```sh
git clone --filter=blob:none --sparse https://github.com/2dust/v2rayNG.git /tmp/v2rayng
git -C /tmp/v2rayng checkout master
git -C /tmp/v2rayng sparse-checkout set V2rayNG/app/src/main/java/com/v2ray/ang V2rayNG/app/src/test/java/com/v2ray/ang

# Last synced commit vs upstream HEAD
git -C /tmp/v2rayng diff "$(cat .github/v2rayng-last-commit)" HEAD -- \
  V2rayNG/app/src/main/java/com/v2ray/ang/fmt \
  V2rayNG/app/src/main/java/com/v2ray/ang/util/Utils.kt

pnpm vitest run test/links
```
