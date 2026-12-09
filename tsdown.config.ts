import { spawnSync } from "node:child_process";
import raw from "unplugin-raw/rolldown";
import { defineConfig } from "tsdown";
import { removeMetaCalls } from "./build-tools/strip-meta.ts";
import { stripDefaultSnippets } from "./build-tools/strip-default-snippets.ts";
import { generateJsonSchema } from "./build-tools/json-schema-generator.ts";

function buildWasm() {
  const result = spawnSync(process.execPath, ["build-tools/build-wasm.mjs"], {
    cwd: process.cwd(),
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`wasm build failed with exit code ${result.status ?? "unknown"}`);
  }
}

export default defineConfig((inlineConfig) => {
  const watch = Boolean(inlineConfig.watch);

  return [
    {
      entry: ["src/index.ts"],
      platform: "neutral",
      outDir: "dist/full",
      plugins: [raw(), generateJsonSchema()],
      publint: !watch,
    },
    {
      entry: ["src/index.ts"],
      platform: "neutral",
      outDir: "dist/with-docs",
      plugins: [raw(), stripDefaultSnippets(), generateJsonSchema()],
      publint: !watch,
    },
    {
      entry: [
        "src/index.ts",
        "src/link/index.ts",
        "src/link/vless.ts",
        "src/link/vmess.ts",
        "src/link/trojan.ts",
        "src/link/shadowsocks.ts",
        "src/link/socks.ts",
        "src/link/wireguard.ts",
        "src/link/hysteria2.ts",
        "src/link/masque.ts",
      ],
      platform: "neutral",
      outDir: "dist",
      plugins: [raw(), removeMetaCalls(), generateJsonSchema()],
      publint: !watch,
      hooks: {
        "build:before": ({ options }) => {
          if (options.watch) return;
          buildWasm();
        },
      },
    },
  ];
});
