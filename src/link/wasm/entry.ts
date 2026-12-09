/**
 * WebAssembly entry point for the link parser/generator.
 *
 * This module is compiled by scriptc into a WASI Preview 1 reactor
 * (`scriptc build --lib --profile profile.json`). It deliberately uses
 * static imports so the whole router is available synchronously: library
 * mode does not support async functions, promises or dynamic imports.
 *
 * The exported functions speak JSON strings so a host (Go, Rust, C, …)
 * never has to understand the Xray object model:
 *
 *   parseLink(link: string)      -> {"ok":true,"data":<outbound>} | {"ok":false,"error":"…"}
 *   generateLink(inbound: string) -> {"ok":true,"data":"vless://…"} | {"ok":false,"error":"…"}
 *
 * The plain TS package keeps its lazy `parseLink`/`generateLink` API; this
 * file is only the WASM boundary.
 */

import type { InboundLike } from "../inboundLike.ts";

import { generateHysteria2, parseHysteria2 } from "../hysteria2.ts";
import { generateMasque, parseMasque } from "../masque.ts";
import { generateShadowsocks, parseShadowsocks } from "../shadowsocks.ts";
import { generateSocks, parseSocks } from "../socks.ts";
import { generateTrojan, parseTrojan } from "../trojan.ts";
import { generateVless, parseVless } from "../vless.ts";
import { generateVmess, parseVmess } from "../vmess.ts";
import { generateWireguard, parseWireguard } from "../wireguard.ts";

function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  return String(e);
}

/** Parse a sharing link into an Xray outbound, as a JSON envelope. */
export function parseLink(link: string): string {
  try {
    const lower = link.toLowerCase();
    let data: unknown;

    if (lower.startsWith("vmess://")) {
      data = parseVmess(link);
    } else if (lower.startsWith("vless://")) {
      data = parseVless(link);
    } else if (lower.startsWith("trojan://")) {
      data = parseTrojan(link);
    } else if (lower.startsWith("ss://")) {
      data = parseShadowsocks(link);
    } else if (
      lower.startsWith("socks://") ||
      lower.startsWith("socks4://") ||
      lower.startsWith("socks5://")
    ) {
      data = parseSocks(link);
    } else if (lower.startsWith("wireguard://")) {
      data = parseWireguard(link);
    } else if (
      lower.startsWith("hysteria2://") ||
      lower.startsWith("hy2://") ||
      lower.startsWith("hysteria://")
    ) {
      data = parseHysteria2(link);
    } else if (lower.startsWith("masque://")) {
      data = parseMasque(link);
    } else {
      throw new Error(`Unsupported link protocol: ${link.slice(0, 30)}...`);
    }

    return JSON.stringify({ ok: true, data });
  } catch (e) {
    return JSON.stringify({ ok: false, error: errorMessage(e) });
  }
}

/** Generate a sharing link from a JSON Xray inbound, as a JSON envelope. */
export function generateLink(json: string): string {
  try {
    const data = JSON.parse(json) as InboundLike;
    let link: string;

    switch (data.protocol) {
      case "vless":
        link = generateVless(data);
        break;
      case "vmess":
        link = generateVmess(data);
        break;
      case "trojan":
        link = generateTrojan(data);
        break;
      case "shadowsocks":
        link = generateShadowsocks(data);
        break;
      case "socks":
      case "mixed":
        link = generateSocks(data);
        break;
      case "wireguard":
        link = generateWireguard(data);
        break;
      case "hysteria":
        link = generateHysteria2(data);
        break;
      case "masque":
        link = generateMasque(data);
        break;
      default:
        throw new Error(`Cannot generate link for protocol: ${String(data.protocol)}`);
    }

    return JSON.stringify({ ok: true, data: link });
  } catch (e) {
    return JSON.stringify({ ok: false, error: errorMessage(e) });
  }
}
