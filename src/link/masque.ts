/**
 * MASQUE link parser and generator.
 *
 * Link format:
 *   masque://{private-key}@{host}:{port}?publickey=...&address=...&dns=...
 *     &alpn=h3&host=...&path=...&headers=...&sni=...#{remarks}
 *
 * Mapping:
 *   - server/port              → settings.address / settings.port
 *   - private key (username)   → streamSettings.masqueSettings.warp.privateKey
 *   - publickey                → streamSettings.masqueSettings.warp.publicKey
 *   - address                  → streamSettings.masqueSettings.warp.address[]
 *   - dns                      → settings.remoteDNS[]
 *   - host/path/headers        → streamSettings.masqueSettings
 *   - alpn                     → streamSettings.tlsSettings.alpn (default h3)
 *
 * `security` is forced to `tls`, `type` to `masque`, and ALPN must be h2 or h3.
 * All declarative mappings live in `linkMap.ts` → `transportMap.masque`.
 */

import type z from "zod";
import type { outbound } from "../schema/outbounds/outbounds.ts";
import type { InboundLike } from "./inboundLike.ts";

import {
  fixUrl,
  parseQueryString,
  buildQueryString,
  decodeComponent,
  encodeComponent,
} from "./base.ts";
import { buildStreamSettings, flattenStreamSettings, type QueryParams } from "./streamSettings.ts";
import { protocolMap } from "./linkMap.ts";
import { applyProtocolFields, prepareQueryParams } from "./protocolUtils.ts";

type Outbound = z.infer<typeof outbound>;

interface MasqueSettings {
  address?: string;
  port?: string | number;
  remoteDNS?: string[];
  secretKey?: string;
}

interface MasqueStreamSettings {
  masqueSettings?: { warp?: { privateKey?: string } };
}

const proto = protocolMap.masque!;
const DEFAULT_PORT = 443;
const DEFAULT_ALPN = "h3";

const splitComma = (value: string): string[] =>
  value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

/* ------------------------------------------------------------------ *
 * parseMasque
 * ------------------------------------------------------------------ */

export function parseMasque(link: string): Outbound {
  const url = new URL(fixUrl(link));

  if (!url.search || url.search === "?") {
    throw new Error("MASQUE link is missing query parameters");
  }

  const address = url.hostname.replace(/^\[|\]$/g, "");
  if (!address) throw new Error("MASQUE link is missing server address");

  const port = url.port ? Number(url.port) : DEFAULT_PORT;
  if (!port) throw new Error("MASQUE link is missing server port");

  const privateKey = decodeComponent(url.username);
  const q = prepareQueryParams(proto, parseQueryString(url.search.slice(1)));

  const alpn = (q["alpn"] || DEFAULT_ALPN).trim().toLowerCase();
  if (alpn !== "h2" && alpn !== "h3") {
    throw new Error(`MASQUE link has unsupported alpn "${alpn}"; expected h2 or h3`);
  }

  // MASQUE always uses TLS; v2rayNG also forces insecure off.
  q["alpn"] = alpn;
  delete q["insecure"];
  delete q["allowInsecure"];

  const outbound = applyProtocolFields(proto, {
    address,
    port,
    queryParams: {},
  });

  const streamSettings = buildStreamSettings(q, address) as Record<string, any> | undefined;
  if (streamSettings) {
    const masqueSettings = (streamSettings.masqueSettings ??= {});
    const warp = (masqueSettings.warp ??= {});

    if (privateKey || q["publickey"] || q["address"]) {
      warp.privateKey = privateKey || warp.privateKey || "";
      warp.publicKey = q["publickey"] || warp.publicKey || "";
      warp.address = q["address"] ? splitComma(q["address"]) : (warp.address ?? []);
      masqueSettings.warp = warp;
    }

    streamSettings.masqueSettings = masqueSettings;
    outbound.streamSettings = streamSettings;
  }

  if (q["dns"]) {
    (outbound.settings as Record<string, any>).remoteDNS = splitComma(q["dns"]);
  }

  outbound.tag = decodeComponent(url.hash.slice(1)) || "none";

  return outbound as Outbound;
}

/* ------------------------------------------------------------------ *
 * generateMasque
 * ------------------------------------------------------------------ */

export function generateMasque(obj: InboundLike): string {
  if (obj.protocol !== "masque") throw new Error(`Expected masque protocol, got ${obj.protocol}`);

  const settings = obj.settings as unknown as MasqueSettings;
  const address =
    typeof settings?.address === "string" ? settings.address : obj.listen || "0.0.0.0";
  const port = settings?.port ?? obj.port;

  if (!address) throw new Error("MASQUE object is missing server address");
  if (!port) throw new Error("MASQUE object is missing server port");

  const streamSettings = obj.streamSettings as unknown as MasqueStreamSettings | undefined;
  const q: QueryParams = flattenStreamSettings(
    streamSettings as unknown as Record<string, any> | undefined,
  );

  q["type"] = "masque";
  q["security"] = "tls";
  if (!q["alpn"]) q["alpn"] = DEFAULT_ALPN;

  // flattenStreamSettings emits booleans as "true"/"false"; v2rayNG emits 1/0.
  if (q["insecure"] === "false") q["insecure"] = "0";
  if (q["allowInsecure"] === "false") q["allowInsecure"] = "0";

  if (Array.isArray(settings?.remoteDNS) && settings.remoteDNS.length > 0) {
    q["dns"] = settings.remoteDNS.join(",");
  }

  const privateKey = streamSettings?.masqueSettings?.warp?.privateKey || settings?.secretKey || "";
  const userInfo = encodeComponent(privateKey);
  const host = address.includes(":") ? `[${address}]` : address;
  const query = buildQueryString(q);
  const remarks = obj.tag || "";

  return `masque://${userInfo}@${host}:${port}${query ? `?${query}` : ""}#${encodeComponent(remarks)}`;
}
