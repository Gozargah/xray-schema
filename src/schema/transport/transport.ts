import z from "zod";
import { rawStream, tcpStream } from "./raw/raw.ts";
import { mkcpStream } from "./mkcp/mkcp.ts";
import { websocketStream } from "./websocket/websocket.ts";
import { grpcStream } from "./grpc/grpc.ts";
import { hysteriaStream } from "./hysteria/hysteria.ts";
import { masqueStream } from "./masque/masque.ts";
import { httpUpgradeStream } from "./httpupgrade/httpupgrade.ts";
import { splithttpStream, xhttpStream } from "./xhttp/xhttp.ts";
import { xdriveStream } from "./xdrive/xdrive.ts";
import { reality } from "./security/reality/reality.ts";
import { tls } from "./security/tls/tls.ts";
import securityDescription from "./securityField.md?raw";
import transportDescription from "./transport.md?raw";

const noSecurity = z.object({
  security: z.literal("none").optional().meta({
    markdownDescription: securityDescription,
  }),
});

const mergeStreamWithOtherFields = <T extends z.ZodRawShape>(schema: z.ZodObject<T>) => {
  return [
    z.object({ ...schema.shape, ...reality.shape }),
    z.object({ ...schema.shape, ...tls.shape }),
    z.object({ ...schema.shape, ...noSecurity.shape }),
  ] as const;
};

const _streamSettings = z
  .union([
    ...mergeStreamWithOtherFields(tcpStream),
    ...mergeStreamWithOtherFields(rawStream),
    ...mergeStreamWithOtherFields(mkcpStream),
    ...mergeStreamWithOtherFields(websocketStream),
    ...mergeStreamWithOtherFields(grpcStream),
    ...mergeStreamWithOtherFields(hysteriaStream),
    ...mergeStreamWithOtherFields(masqueStream),
    ...mergeStreamWithOtherFields(httpUpgradeStream),
    ...mergeStreamWithOtherFields(xhttpStream),
    ...mergeStreamWithOtherFields(splithttpStream),
    ...mergeStreamWithOtherFields(xdriveStream),
  ])
  .meta({
    ifThenLogic: true,
    discriminator: "method",
    discriminatorAliases: ["network"],
    secondaryDiscriminator: "security",
    markdownDescription: transportDescription,
  });

export type StreamSettings = any;
export const streamSettings: z.ZodType<StreamSettings> = z.preprocess((val) => {
  if (val && typeof val === "object" && !Array.isArray(val)) {
    const obj = val as Record<string, any>;
    if ("network" in obj && !("method" in obj)) {
      const clone = { ...obj };
      clone.method = clone.network;
      delete clone.network;
      return clone;
    }
  }
  return val;
}, _streamSettings as any) as any;
