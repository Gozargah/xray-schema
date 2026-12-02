import z from "zod";
import multiplexDescription from "./multiplex.md?raw";
import multiplexConcurrencyDescription from "./multiplexConcurrency.md?raw";

export const multiplexSchema = z
  .object({
    concurrency: z.int().min(0).optional().meta({
      markdownDescription: multiplexConcurrencyDescription,
    }),
  })
  .meta({
    markdownDescription: multiplexDescription,
  });
