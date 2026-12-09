#!/usr/bin/env node
/**
 * Build the link parser/generator as a WASI Preview 1 reactor and shrink it
 * with Binaryen's wasm-opt.
 *
 * Requires `zig` on PATH (scriptc uses it to link wasm32-wasi) and the
 * `@scriptc/runtime-wasm32-wasi` runtime pack at the compiler's version.
 *
 * The feature flags passed to wasm-opt are deliberately limited to proposals
 * wazero supports. In particular --enable-gc must stay off: it lets wasm-opt
 * emit typed function references that wazero rejects at instantiation.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const profile = resolve("src/link/wasm/profile.json");
const out = resolve("dist/link.wasm");
const work = mkdtempSync(join(tmpdir(), "xray-link-wasm-"));
const raw = join(work, "link.raw.wasm");

mkdirSync(dirname(out), { recursive: true });

/** Prefer the workspace-installed binary, fall back to PATH. */
function tool(name) {
  const local = resolve(`node_modules/.bin/${name}${process.platform === "win32" ? ".cmd" : ""}`);
  return existsSync(local) ? local : name;
}

function run(command, args, env, stdout = "inherit") {
  const result = spawnSync(command, args, {
    stdio: ["inherit", stdout, "inherit"],
    shell: process.platform === "win32",
    env: { ...process.env, ...env },
  });
  if (result.error) {
    console.error(result.error.message);
    process.exit(1);
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

try {
  run(
    tool("scriptc"),
    ["build", "--lib", "--profile", profile, "--out", raw],
    { SCRIPTC_TARGET: "wasm32-wasi" },
    "ignore",
  );

  run(tool("wasm-opt"), [
    "-Oz",
    "-c",
    // Features scriptc's runtime uses, kept to wazero-compatible proposals.
    "--enable-bulk-memory",
    "--enable-bulk-memory-opt",
    "--enable-nontrapping-float-to-int",
    "--enable-sign-ext",
    "--enable-mutable-globals",
    "--enable-multivalue",
    "--enable-reference-types",
    // Drop everything not needed at run time.
    "--strip-debug",
    "--strip-dwarf",
    "--strip-producers",
    "--strip-target-features",
    "--strip-toolchain-annotations",
    "--remove-unused-names",
    "--remove-unused-module-elements",
    // Size-oriented passes.
    "--vacuum",
    "--duplicate-function-elimination",
    "--code-folding",
    "--signature-pruning",
    "--type-merging",
    "--type-refining",
    "--reorder-functions",
    "--reorder-locals",
    "--coalesce-locals",
    "--merge-blocks",
    "--simplify-globals-optimizing",
    "--local-cse",
    "--abstract-type-refining",
    raw,
    "-o",
    out,
  ]);
  console.log(out);
} finally {
  rmSync(work, { recursive: true, force: true });
}
