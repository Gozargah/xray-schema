import z from "zod";
import xdriveDescription from "./xdrive.md?raw";
import xdriveSettingsFieldDescription from "./xdriveSettingsField.md?raw";
import networkDescription from "../methodField.md?raw";
import { transportBase } from "../base.ts";

export const xdriveStream = transportBase
  .extend({
    method: z.literal("xdrive").meta({
      markdownDescription: networkDescription,
    }),
    xdriveSettings: z.object({}).loose().optional().meta({
      markdownDescription: xdriveSettingsFieldDescription,
    }),
  })
  .meta({
    markdownDescription: xdriveDescription,
  });
