import z from "zod";
import multiplexDescription from "./multiplex.md?raw";
import multiplexConcurrencyDescription from "./multiplexConcurrency.md?raw";
import multiplexMaxInnerConnsDescription from "./multiplexMaxInnerConns.md?raw";
import multiplexMaxReuseTimesDescription from "./multiplexMaxReuseTimes.md?raw";
import multiplexXudpMaxInnerConnsDescription from "./multiplexXudpMaxInnerConns.md?raw";
import multiplexXudpMaxReuseTimesDescription from "./multiplexXudpMaxReuseTimes.md?raw";
import multiplexXudpProxyUdp443Description from "./multiplexXudpProxyUdp443.md?raw";

export const multiplex = z
  .object({
    concurrency: z.int().optional().meta({
      deprecated: true,
      deprecationMessage: "use `maxInnerConns` instead",
      markdownDescription: multiplexConcurrencyDescription,
    }),
    maxInnerConns: z.int().default(0).optional().meta({
      markdownDescription: multiplexMaxInnerConnsDescription,
    }),
    maxReuseTimes: z.int().default(1024).optional().meta({
      markdownDescription: multiplexMaxReuseTimesDescription,
    }),
    xudpMaxInnerConns: z.int().default(0).optional().meta({
      markdownDescription: multiplexXudpMaxInnerConnsDescription,
    }),
    xudpMaxReuseTimes: z.int().default(1024).optional().meta({
      markdownDescription: multiplexXudpMaxReuseTimesDescription,
    }),
    xudpProxyUDP443: z.enum(["reject", "allow", "skip"]).default("reject").optional().meta({
      markdownDescription: multiplexXudpProxyUdp443Description,
    }),
  })
  .meta({
    markdownDescription: multiplexDescription,
  });
