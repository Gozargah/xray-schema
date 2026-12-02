import z from "zod";
import multiplexDescription from "./multiplex.md?raw";
import multiplexConcurrencyDescription from "./multiplexConcurrency.md?raw";

export const multiplex = z
  .object({
    concurrency: z.int().optional().meta({
      markdownDescription: multiplexConcurrencyDescription,
    }),
  })
  .meta({
    markdownDescription: multiplexDescription,
  });
