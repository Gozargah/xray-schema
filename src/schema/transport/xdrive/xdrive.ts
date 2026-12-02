import z from "zod";
import { transportBase } from "../base";
import networkDescription from "../methodField.md?raw";
import xdriveDescription from "./xdrive.md?raw";
import xdriveSettingsDescription from "./xdriveSettings.md?raw";

export const xdriveStream = transportBase
  .extend({
    method: z.literal("xdrive").meta({
      markdownDescription: networkDescription,
    }),
    xdriveSettings: z.object({}).loose().optional().meta({
      markdownDescription: xdriveSettingsDescription,
    }),
  })
  .meta({
    markdownDescription: xdriveDescription,
  });
