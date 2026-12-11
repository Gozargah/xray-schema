import z from "zod";
import { headerCustomSettingsObject } from "./customSettingsObject.ts";
import { sudoku } from "./sudoku.ts";
import tcpFinalmaskDescription from "./tcpFinalmask.md?raw";
import tcpTypeDescription from "./tcpType.md?raw";
import headerCustomTcpDescription from "./headerCustomTcp.md?raw";
import fragmentDescription from "./fragment.md?raw";
import packetsDescription from "./packets.md?raw";
import lengthsDescription from "./lengths.md?raw";
import delaysDescription from "./delays.md?raw";
import maxSplitDescription from "./maxSplit.md?raw";
import delayDescription from "./delay.md?raw";
import filterDescription from "./filter.md?raw";
import allowedSourceIPsDescription from "./allowedSourceIPs.md?raw";
import blockedSourceIPsDescription from "./blockedSourceIPs.md?raw";
import proxyProtocolDescription from "./proxyProtocol.md?raw";
import proxyProtocolVersionDescription from "./proxyProtocolVersion.md?raw";

const tcpHeaderCustom = z
  .object({
    type: z.literal("header-custom").meta({
      markdownDescription: tcpTypeDescription,
    }),
    settings: z
      .object({
        clients: z.array(z.array(headerCustomSettingsObject)),
        servers: z.array(z.array(headerCustomSettingsObject)),
        errors: z.array(z.array(headerCustomSettingsObject)),
      })
      .meta({
        markdownDescription: headerCustomTcpDescription,
      }),
  })
  .meta({
    markdownDescription: headerCustomTcpDescription,
  });

const tcpProxyProtocol = z
  .object({
    type: z.literal("proxy-protocol").meta({
      markdownDescription: tcpTypeDescription,
    }),
    settings: z
      .object({
        version: z.literal(1).or(z.literal(2)).default(2).optional().meta({
          markdownDescription: proxyProtocolVersionDescription,
        }),
      })
      .meta({
        markdownDescription: proxyProtocolDescription,
      }),
  })
  .meta({
    markdownDescription: proxyProtocolDescription,
  });

const tcpFragment = z
  .object({
    type: z.literal("fragment").meta({
      markdownDescription: tcpTypeDescription,
    }),
    settings: z
      .object({
        packets: z
          .string()
          .or(z.enum(["1-3", "tlshello"]))
          .meta({
            markdownDescription: packetsDescription,
          }),
        length: z.string().or(z.number()).meta({
          deprecated: true,
          deprecationMessage: "use `lengths` option instead",
          markdownDescription: `Packet length or range used by the TCP fragment layer.`,
        }),
        lengths: z.array(z.string()).meta({
          markdownDescription: lengthsDescription,
        }),
        delay: z.string().or(z.number()).meta({
          deprecated: true,
          deprecationMessage: "use `delays` option instead",
          markdownDescription: delayDescription,
        }),
        delays: z.array(z.string()).meta({
          markdownDescription: delaysDescription,
        }),
        maxSplit: z.string().or(z.number()).meta({
          markdownDescription: maxSplitDescription,
        }),
      })
      .meta({
        defaultSnippets: [
          {
            label: "tlshello 100-200",
            description: "a fragmentation example from docs",
            body: {
              packets: "tlshello",
              lengths: ["3-5", "6-8", "10-20"],
              delays: ["10-20"],
              maxSplit: "3-6",
            },
          },
        ],
        markdownDescription: fragmentDescription,
      }),
  })
  .meta({
    markdownDescription: fragmentDescription,
  });

const tcpFilter = z
  .object({
    type: z.literal("filter").meta({
      markdownDescription: tcpTypeDescription,
    }),
    settings: z
      .object({
        allowedSourceIPs: z.array(z.string()).optional().meta({
          markdownDescription: allowedSourceIPsDescription,
        }),
        blockedSourceIPs: z.array(z.string()).optional().meta({
          markdownDescription: blockedSourceIPsDescription,
        }),
      })
      .meta({
        markdownDescription: filterDescription,
      }),
  })
  .meta({
    markdownDescription: filterDescription,
  });

export const tcpFinalmask = z
  .array(
    z.discriminatedUnion("type", [
      tcpHeaderCustom,
      tcpProxyProtocol,
      tcpFragment,
      sudoku,
      tcpFilter,
    ]),
  )
  .meta({
    markdownDescription: tcpFinalmaskDescription,
  });
