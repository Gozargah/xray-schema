import { describe, it, expect } from "vitest";
import { parseMasque, generateMasque } from "../../src/link/masque.ts";
import { parseLink } from "../../src/link/parseLink.ts";
import { generateLink } from "../../src/link/generateLink.ts";
import { xraySchema } from "../../src/schema.ts";

const fullLink =
  "masque://my-secret-key@masque.example.com:443/?publickey=my-public-key&address=172.16.0.2%2F32&dns=1.1.1.1&alpn=h3&host=masque.example.com&path=%2Fmasque-path&headers=%7B%22HeaderKey%22%3A%22HeaderVal%22%7D#Test%20Masque";

const links = [
  fullLink,
  "masque://secret@example.com:8443/?publickey=pubkey&address=10.0.0.1#Minimal",
  "masque://secret@example.com:443/?publickey=pubkey&alpn=h2#H2",
  "masque://secret@[2001:db8::1]:443/?publickey=pubkey#IPv6",
  "masque://secret@example.com/?publickey=pubkey#DefaultPort",
];

describe("masque parse + zod validation", () => {
  for (const link of links) {
    const label = link.slice(0, 70);
    it(`validates: ${label}...`, () => {
      const ob = parseMasque(link);
      const config = { outbounds: [ob] };
      const res = xraySchema.safeParse(config);
      expect(res.success, res.success ? "" : JSON.stringify(res.error.issues, null, 2)).toBe(true);
    });
  }
});

describe("masque field extraction", () => {
  it("maps server, keys, address, DNS, ALPN, host/path/headers", () => {
    const ob: any = parseMasque(fullLink);

    expect(ob.protocol).toBe("masque");
    expect(ob.settings.address).toBe("masque.example.com");
    expect(ob.settings.port).toBe(443);
    expect(ob.settings.remoteDNS).toEqual(["1.1.1.1"]);

    expect(ob.streamSettings.method).toBe("masque");
    expect(ob.streamSettings.security).toBe("tls");
    expect(ob.streamSettings.tlsSettings.alpn).toEqual(["h3"]);

    expect(ob.streamSettings.masqueSettings.host).toBe("masque.example.com");
    expect(ob.streamSettings.masqueSettings.path).toBe("/masque-path");
    expect(ob.streamSettings.masqueSettings.headers).toEqual({
      HeaderKey: "HeaderVal",
    });
    expect(ob.streamSettings.masqueSettings.warp).toEqual({
      privateKey: "my-secret-key",
      publicKey: "my-public-key",
      address: ["172.16.0.2/32"],
    });

    expect(ob.tag).toBe("Test Masque");
  });

  it("defaults ALPN to h3", () => {
    const ob: any = parseMasque("masque://secret@example.com:443/?publickey=pubkey&address=10.0.0.1");
    expect(ob.streamSettings.tlsSettings.alpn).toEqual(["h3"]);
  });

  it("allows h2 ALPN", () => {
    const ob: any = parseMasque("masque://secret@example.com:443/?publickey=pubkey&alpn=h2");
    expect(ob.streamSettings.tlsSettings.alpn).toEqual(["h2"]);
  });

  it("rejects unsupported ALPN", () => {
    expect(() => parseMasque("masque://secret@example.com:443/?publickey=pubkey&alpn=h1")).toThrow(
      "unsupported alpn",
    );
  });

  it("rejects a link without query parameters", () => {
    expect(() => parseMasque("masque://secret@example.com:443")).toThrow("query parameters");
  });

  it("defaults remarks to none when the fragment is empty", () => {
    const ob: any = parseMasque("masque://secret@example.com:443/?publickey=pubkey");
    expect(ob.tag).toBe("none");
  });

  it("defaults the port to 443", () => {
    const ob: any = parseMasque("masque://secret@example.com/?publickey=pubkey");
    expect(ob.settings.port).toBe(443);
  });

  it("strips IPv6 brackets from the server address", () => {
    const ob: any = parseMasque("masque://secret@[2001:db8::1]:443/?publickey=pubkey");
    expect(ob.settings.address).toBe("2001:db8::1");
  });
});

describe("masque round-trip", () => {
  it("generateMasque(parseMasque(x)) preserves the link fields", () => {
    const ob: any = parseMasque(fullLink);
    const regen = generateMasque(ob);
    const ob2: any = parseMasque(regen);

    expect(ob2.settings.address).toBe(ob.settings.address);
    expect(ob2.settings.port).toBe(ob.settings.port);
    expect(ob2.settings.remoteDNS).toEqual(ob.settings.remoteDNS);
    expect(ob2.streamSettings.tlsSettings.alpn).toEqual(ob.streamSettings.tlsSettings.alpn);
    expect(ob2.streamSettings.masqueSettings.host).toBe(ob.streamSettings.masqueSettings.host);
    expect(ob2.streamSettings.masqueSettings.path).toBe(ob.streamSettings.masqueSettings.path);
    expect(ob2.streamSettings.masqueSettings.headers).toEqual(
      ob.streamSettings.masqueSettings.headers,
    );
    expect(ob2.streamSettings.masqueSettings.warp).toEqual(
      ob.streamSettings.masqueSettings.warp,
    );
    expect(ob2.tag).toBe(ob.tag);
  });

  it("dispatches through parseLink and generateLink", async () => {
    const outbound = await parseLink(fullLink);
    expect(outbound.protocol).toBe("masque");

    const link = await generateLink(outbound as any);
    expect(link.startsWith("masque://")).toBe(true);
    expect(link).toContain("publickey=my-public-key");
  });
});
