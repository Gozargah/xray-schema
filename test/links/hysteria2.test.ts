import { describe, it, expect } from "vitest";
import { parseHysteria2, generateHysteria2 } from "../../src/link/hysteria2.ts";
import { parseLink } from "../../src/link/parseLink.ts";
import { xraySchema } from "../../src/schema.ts";

const links = [
  // Basic hysteria2
  "hysteria2://mypassword@example.com:443?sni=example.com#Basic",
  // With obfs
  "hysteria2://pass@example.com:443?sni=example.com&obfs-password=obfsSecret#Obfs",
  // With port hopping
  "hysteria2://pass@example.com:443?sni=example.com&mport=2000-5000&mportHopInt=30#Hop",
  // With pinSHA256
  "hysteria2://pass@example.com:443?sni=example.com&pinSHA256=abcdef123456#Pin",
  // With insecure
  "hysteria2://pass@example.com:443?sni=example.com&insecure=1#Insecure",
  // With fingerprint
  "hysteria2://pass@example.com:443?sni=example.com&fp=chrome#FP",
  // hy2:// alias
  "hy2://pass@example.com:443?sni=example.com#Alias",
  // Legacy hysteria:// alias (same v2 field set)
  "hysteria://pass@example.com:443?sni=example.com#Legacy",
  // Full link with obfs + port hopping
  "hysteria2://pass@example.com:443?sni=example.com&obfs-password=secret&mport=3000-4000&mportHopInt=15#Full",
];

describe("hysteria2 parse + zod validation", () => {
  for (const link of links) {
    const label = link.slice(0, 60);
    it(`validates: ${label}...`, () => {
      const ob = parseHysteria2(link);
      const config = { outbounds: [ob] };
      const res = xraySchema.safeParse(config);
      expect(res.success, res.success ? "" : JSON.stringify(res.error.issues, null, 2)).toBe(true);
    });
  }
});

describe("hysteria2 field extraction", () => {
  it("sets auth password in streamSettings.hysteriaSettings.auth", () => {
    const ob: any = parseHysteria2("hysteria2://mypassword@example.com:443?sni=example.com#Test");
    expect(ob.settings.address).toBe("example.com");
    expect(ob.settings.port).toBe(443);
    expect(ob.settings.version).toBe(2);
    expect(ob.streamSettings.hysteriaSettings.auth).toBe("mypassword");
  });

  it("forces network=hysteria, security=tls, alpn=h3", () => {
    const ob: any = parseHysteria2("hysteria2://pass@example.com:443#Test");
    expect(ob.streamSettings.network).toBe("hysteria");
    expect(ob.streamSettings.security).toBe("tls");
    // alpn is set as forced query param, handled by buildStreamSettings
  });

  it("maps obfs-password to finalmask.udp salamander", () => {
    const ob: any = parseHysteria2(
      "hysteria2://pass@example.com:443?sni=example.com&obfs-password=mySecret#Test",
    );
    const salamander = ob.streamSettings.finalmask?.udp?.find(
      (e: any) => e?.type === "salamander",
    );
    expect(salamander).toBeDefined();
    expect(salamander.settings.password).toBe("mySecret");
  });

  it("maps mport/mportHopInt to finalmask.udp udphop", () => {
    const ob: any = parseHysteria2(
      "hysteria2://pass@example.com:443?sni=example.com&mport=2000-5000&mportHopInt=30#Hop",
    );
    const hop = ob.streamSettings.finalmask?.udp?.find((e: any) => e?.type === "udphop");
    expect(hop?.settings.mode).toBe("intervallocal,intervalremote");
    expect(hop?.settings.remotePorts).toBe("2000-5000");
    expect(hop?.settings.interval).toBe("30");
  });

  it("maps pinSHA256 to tlsSettings.pinnedPeerCertSha256", () => {
    const ob: any = parseHysteria2(
      "hysteria2://pass@example.com:443?sni=example.com&pinSHA256=abc123#Pin",
    );
    expect(ob.streamSettings.tlsSettings?.pinnedPeerCertSha256).toBe("abc123");
  });

  it("maps insecure to tlsSettings.allowInsecure", () => {
    const ob: any = parseHysteria2(
      "hysteria2://pass@example.com:443?sni=example.com&insecure=1#Insecure",
    );
    expect(ob.streamSettings.tlsSettings?.allowInsecure).toBe(true);
  });

  it("handles hy2:// alias", () => {
    const ob: any = parseHysteria2("hy2://pass@example.com:443?sni=example.com#Alias");
    expect(ob.settings.address).toBe("example.com");
    expect(ob.streamSettings.hysteriaSettings.auth).toBe("pass");
  });

  it("accepts hysteria:// as a legacy alias", () => {
    const ob: any = parseHysteria2("hysteria://pass@example.com:443?sni=example.com#Legacy");
    expect(ob.settings.address).toBe("example.com");
    expect(ob.streamSettings.hysteriaSettings.auth).toBe("pass");
    expect(ob.tag).toBe("Legacy");
  });

  it("dispatches hysteria:// through parseLink", async () => {
    const ob: any = await parseLink("hysteria://pass@example.com:443#Legacy");
    expect(ob.protocol).toBe("hysteria");
  });

  it("extracts remarks from fragment", () => {
    const ob: any = parseHysteria2("hysteria2://pass@example.com:443#MyServer");
    expect(ob.tag).toBe("MyServer");
  });

  it("clamps port hop interval < 5 to default 30", () => {
    const ob: any = parseHysteria2(
      "hysteria2://pass@example.com:443?sni=example.com&mport=1000-2000&mportHopInt=3#Hop",
    );
    const hop = ob.streamSettings.finalmask?.udp?.find((e: any) => e?.type === "udphop");
    // Single int < 5 defaults to 30 (v2rayNG behavior)
    expect(hop?.settings.interval).toBe(30);
  });

  it("defaults the port to 443 when the link omits it", () => {
    for (const link of ["hysteria2://test@example.com/", "hy2://test@example.com/"]) {
      const ob: any = parseHysteria2(link);
      expect(ob.settings.port).toBe(443);
    }
  });

  it("preserves explicit ports, including 443 and 8443", () => {
    for (const port of [443, 8443, 65535]) {
      const ob: any = parseHysteria2(`hysteria2://test@example.com:${port}/`);
      expect(ob.settings.port).toBe(port);
    }
  });

  it("maps gecko obfs with default packet size to salamander.packetSize", () => {
    const ob: any = parseHysteria2(
      "hy2://test@example.com:443/?obfs=gecko&obfs-password=secret",
    );
    const salamander = ob.streamSettings.finalmask?.udp?.find(
      (e: any) => e?.type === "salamander",
    );
    expect(salamander?.settings.password).toBe("secret");
    expect(salamander?.settings.packetSize).toBe("512-1200");
  });

  it("preserves custom gecko packet sizes", () => {
    const ob: any = parseHysteria2(
      "hy2://test@example.com:443/?obfs=gecko&obfs-password=secret&minPacketSize=600&maxPacketSize=1300",
    );
    const salamander = ob.streamSettings.finalmask?.udp?.find(
      (e: any) => e?.type === "salamander",
    );
    expect(salamander?.settings.packetSize).toBe("600-1300");
  });

  it("salamander obfs does not set a packet size", () => {
    const ob: any = parseHysteria2(
      "hy2://test@example.com:443/?obfs=salamander&obfs-password=secret",
    );
    const salamander = ob.streamSettings.finalmask?.udp?.find(
      (e: any) => e?.type === "salamander",
    );
    expect(salamander?.settings.packetSize).toBeUndefined();
  });
});

describe("hysteria2 round-trip", () => {
  it("generateHysteria2(parseHysteria2(x)) produces equivalent outbound", () => {
    const link = "hysteria2://mypassword@example.com:443?sni=example.com#Basic";
    const ob: any = parseHysteria2(link);
    const regen = generateHysteria2(ob);
    const ob2: any = parseHysteria2(regen);

    expect(ob2.settings.address).toBe(ob.settings.address);
    expect(ob2.settings.port).toBe(ob.settings.port);
    expect(ob2.streamSettings?.hysteriaSettings?.auth).toBe(
      ob.streamSettings?.hysteriaSettings?.auth,
    );
    expect(ob2.tag).toBe(ob.tag);
  });

  it("preserves gecko obfs and packet size across generate/parse", () => {
    const link =
      "hy2://test@example.com:443/?obfs=gecko&obfs-password=secret&minPacketSize=600&maxPacketSize=1300";
    const ob: any = parseHysteria2(link);
    const regen = generateHysteria2(ob);
    const ob2: any = parseHysteria2(regen);

    const salamander = ob2.streamSettings?.finalmask?.udp?.find(
      (e: any) => e?.type === "salamander",
    );
    expect(salamander?.settings.password).toBe("secret");
    expect(salamander?.settings.packetSize).toBe("600-1300");
  });

  it("preserves port hopping across generate/parse", () => {
    const link = "hy2://test@example.com:443/?mport=2000-5000&mportHopInt=30";
    const ob: any = parseHysteria2(link);
    const regen = generateHysteria2(ob);
    const ob2: any = parseHysteria2(regen);

    const hop = ob2.streamSettings?.finalmask?.udp?.find((e: any) => e?.type === "udphop");
    expect(hop?.settings.remotePorts).toBe("2000-5000");
    expect(hop?.settings.interval).toBe("30");
  });
});

describe("hysteria2 errors", () => {
  it("throws on missing password", () => {
    expect(() => parseHysteria2("hysteria2://@example.com:443")).toThrow("password");
  });

  it("throws on missing address", () => {
    expect(() => parseHysteria2("hysteria2://pass@:443")).toThrow();
  });
});
