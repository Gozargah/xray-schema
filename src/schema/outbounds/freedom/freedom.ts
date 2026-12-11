import z from "zod";
import { portLikeSchema } from "../../inbounds/baseInbound/baseInbound";
import { outboundSchemaBase } from "../baseOutbound/baseOutbound";
import freedomDescription from "./freedom.md?raw";
import freedomSettingsDescription from "./freedomSettings.md?raw";
import freedomDomainStrategyDescription from "./freedomDomainStrategy.md?raw";
import freedomRedirectDescription from "./freedomRedirect.md?raw";
import freedomUserLevelDescription from "./freedomUserLevel.md?raw";
import freedomFragmentDescription from "./freedomFragment.md?raw";
import freedomNoisesDescription from "./freedomNoises.md?raw";
import freedomProxyProtocolDescription from "./freedomProxyProtocol.md?raw";
import freedomFinalRulesDescription from "./freedomFinalRules.md?raw";
import freedomFinalRuleDescription from "./freedomFinalRule.md?raw";
import freedomFinalRuleActionDescription from "./freedomFinalRuleAction.md?raw";
import freedomFinalRuleNetworkDescription from "./freedomFinalRuleNetwork.md?raw";
import freedomFinalRulePortDescription from "./freedomFinalRulePort.md?raw";
import freedomFinalRuleIpDescription from "./freedomFinalRuleIp.md?raw";
import freedomFinalRuleBlockDelayDescription from "./freedomFinalRuleBlockDelay.md?raw";
import freedomFirewallDescription from "./freedomFirewall.md?raw";
import freedomFirewallRuleDescription from "./freedomFirewallRule.md?raw";
import freedomFirewallRuleActionDescription from "./freedomFirewallRuleAction.md?raw";
import freedomFirewallRuleNetworkDescription from "./freedomFirewallRuleNetwork.md?raw";
import freedomFirewallRulePortDescription from "./freedomFirewallRulePort.md?raw";
import freedomFirewallRuleIpDescription from "./freedomFirewallRuleIp.md?raw";
import freedomFirewallRuleDelayDescription from "./freedomFirewallRuleDelay.md?raw";
import freedomFirewallRuleLogLevelDescription from "./freedomFirewallRuleLogLevel.md?raw";
import freedomFirewallRuleReplyDescription from "./freedomFirewallRuleReply.md?raw";
import freedomReplyTypeDescription from "./freedomReplyType.md?raw";
import freedomReplyCustomResponseDataDescription from "./freedomReplyCustomResponseData.md?raw";
import freedomNoisePacketDescription from "./freedomNoisePacket.md?raw";

const fragment = z
  .object({
    length: z.number().or(z.string()).meta({
      markdownDescription: "Fragment packet length (bytes).",
    }),
    interval: z.number().or(z.string()).meta({
      markdownDescription:
        'Fragment interval (ms). \nWhen `interval` is 0 and `"packets": "tlshello"` is set, the fragmented Client Hello will be sent in one TCP packet (provided its original size does not exceed MSS or MTU causing automatic system fragmentation).',
    }),
    packets: z
      .string()
      .or(z.enum(["1-3", "tlshello"]))
      .or(z.string())
      .meta({
        markdownDescription:
          'Supports two fragmentation modes. `"1-3"` is TCP stream slicing, applied to the 1st through 3rd data writes by the client. `"tlshello"` is TLS handshake packet slicing.',
      }),
  })
  .meta({
    markdownDescription: freedomFragmentDescription,
  });

const noise = z.object({
  type: z.enum(["rand", "str", "base64"]).meta({
    markdownDescription:
      'Noise packet type. Currently supports `"rand"` (random data), `"str"` (user-defined string), and `"base64"` (base64-encoded custom binary data).',
  }),
  packet: z.string().meta({
    markdownDescription: freedomNoisePacketDescription,
  }),
  delay: z.int().or(z.string()).optional().meta({
    markdownDescription:
      "Delay in milliseconds. After sending this noise packet, the core waits for this duration before sending the next noise packet or real data. Defaults to no wait. It is an [Int32Range](https://xtls.github.io/en/development/intro/guide.html#int32range) type.",
  }),
});

const finalRule = z
  .object({
    action: z.enum(["allow", "block"]).meta({
      markdownDescription: freedomFinalRuleActionDescription,
    }),
    network: z.enum(["tcp", "udp", "tcp,udp"]).meta({
      markdownDescription: freedomFinalRuleNetworkDescription,
    }),
    port: portLikeSchema.meta({
      markdownDescription: freedomFinalRulePortDescription,
    }),
    ip: z.array(z.string()).optional().meta({
      markdownDescription: freedomFinalRuleIpDescription,
    }),
    blockDelay: z.string().optional().meta({
      markdownDescription: freedomFinalRuleBlockDelayDescription,
    }),
  })
  .meta({
    markdownDescription: freedomFinalRuleDescription,
  });

const reply = z.object({
  type: z.enum(["none", "http", "custom"]).default("none").optional().meta({
    markdownDescription: freedomReplyTypeDescription,
  }),
  customResponseData: z.string().optional().meta({
    markdownDescription: freedomReplyCustomResponseDataDescription,
  }),
});

const firewallRule = z
  .object({
    action: z.enum(["allow", "block"]).meta({
      markdownDescription: freedomFirewallRuleActionDescription,
    }),
    network: z.enum(["tcp", "udp", "tcp,udp"]).optional().meta({
      markdownDescription: freedomFirewallRuleNetworkDescription,
    }),
    port: portLikeSchema.optional().meta({
      markdownDescription: freedomFirewallRulePortDescription,
    }),
    ip: z.array(z.string()).optional().meta({
      markdownDescription: freedomFirewallRuleIpDescription,
    }),
    delay: z.number().or(z.string()).optional().meta({
      markdownDescription: freedomFirewallRuleDelayDescription,
    }),
    logLevel: z.enum(["none", "debug", "info", "warning", "error"]).optional().meta({
      markdownDescription: freedomFirewallRuleLogLevelDescription,
    }),
    reply: reply.optional().meta({
      markdownDescription: freedomFirewallRuleReplyDescription,
    }),
  })
  .meta({
    markdownDescription: freedomFirewallRuleDescription,
  });

export const freedom = outboundSchemaBase
  .extend({
    protocol: z.literal("freedom").or(z.literal("direct")),
    settings: z
      .object({
        domainStrategy: z
          .enum([
            "AsIs",
            "UseIP",
            "UseIPv6v4",
            "UseIPv6",
            "UseIPv4v6",
            "UseIPv4",
            "ForceIP",
            "ForceIPv6v4",
            "ForceIPv6",
            "ForceIPv4v6",
            "ForceIPv4",
          ])
          .default("AsIs")
          .optional()
          .meta({
            deprecated: true,
            markdownDescription: freedomDomainStrategyDescription,
          }),
        redirect: z.string().optional().meta({
          markdownDescription: freedomRedirectDescription,
        }),
        userLevel: z.int().default(0).optional().meta({
          markdownDescription: freedomUserLevelDescription,
        }),
        fragment: fragment.optional().meta({
          deprecated: true,
        }),
        noises: z.array(noise).optional().meta({
          deprecated: true,
          markdownDescription: freedomNoisesDescription,
        }),
        proxyProtocol: z.literal(0).or(z.literal(1)).or(z.literal(2)).default(0).optional().meta({
          deprecated: true,
          deprecationMessage:
            "`proxyProtocol` is no longer documented for the Freedom outbound; use the FinalMask `proxy-protocol` layer instead.",
          markdownDescription: freedomProxyProtocolDescription,
        }),
        finalRules: z.array(finalRule).default([]).optional().meta({
          deprecated: true,
          deprecationMessage: "use `firewall` instead",
          markdownDescription: freedomFinalRulesDescription,
        }),
        firewall: z.array(firewallRule).optional().meta({
          markdownDescription: freedomFirewallDescription,
        }),
      })
      .optional()
      .meta({
        markdownDescription: freedomSettingsDescription,
      }),
  })
  .meta({
    markdownDescription: freedomDescription,
  });
