# Link parser / generator as WebAssembly

This directory builds the TypeScript link logic into a **WASI Preview 1
reactor** with [scriptc](https://github.com/vercel-labs/scriptc), then shrinks it
with Binaryen's `wasm-opt`, so a Go (or Rust, C, …) host can call it without
embedding a JavaScript runtime.

The WebAssembly module is produced from [`entry.ts`](./entry.ts) using
[`profile.json`](./profile.json) and is part of the normal build:

```sh
pnpm build
# -> dist/link.wasm as part of the regular tsdown build

pnpm wasm
# rebuild only dist/link.wasm (~1.07 MB)
```

`pnpm build` (tsdown) cleans `dist` first, then builds the wasm in the main
config's `build:before` hook so `publint` sees it. The published package exposes
it as `@gozargah/xray-schema/link.wasm`; `watch` mode skips the wasm step.

Requirements:

- Node.js 24+
- [`zig`](https://ziglang.org) on `PATH` (scriptc uses it to link `wasm32-wasi`)
- `pnpm install` (installs the pinned `scriptc`,
  `@scriptc/runtime-wasm32-wasi` and `binaryen` versions)

The `wasm-opt` flags in [`build-tools/build-wasm.mjs`](../../../build-tools/build-wasm.mjs)
are limited to proposals wazero supports. In particular, `--enable-gc` is
intentionally not used: it produces a slightly smaller module with typed
function references that wazero currently rejects at instantiation.

## Exports

Both functions take and return a JSON string:

| Export               | Input                      | Output                                                      |
| -------------------- | -------------------------- | ----------------------------------------------------------- |
| `xray_link_parse`    | sharing link               | `{"ok":true,"data":<outbound>}` / `{"ok":false,"error":…}`  |
| `xray_link_generate` | inbound (or outbound) JSON | `{"ok":true,"data":"vless://…"}` / `{"ok":false,"error":…}` |

Errors are caught inside the module, so malformed input returns a normal
`{"ok":false}` envelope instead of trapping the instance.

The module also exports `_initialize`, `xray_link_init`, `scriptc_alloc` and
`scriptc_free`. Call `_initialize` once, then `xray_link_init`, before the
first call.

## Go host with wazero

`wazero` is a pure-Go WebAssembly runtime, so this adds no cgo dependency.

```go
package xraylink

import (
	"context"
	"embed"
	"encoding/binary"
	"encoding/json"
	"fmt"

	"github.com/tetratelabs/wazero"
	"github.com/tetratelabs/wazero/api"
	"github.com/tetratelabs/wazero/imports/wasi_snapshot_preview1"
)

//go:embed link.wasm
var wasmFS embed.FS

// Envelope is the JSON shape returned by both exports.
type Envelope struct {
	OK    bool            `json:"ok"`
	Data  json.RawMessage `json:"data"`
	Error string          `json:"error"`
}

type Linker struct {
	ctx      context.Context
	runtime  wazero.Runtime
	module   api.Module
	alloc    api.Function
	free     api.Function
	parse    api.Function
	generate api.Function
}

func NewLinker(ctx context.Context) (*Linker, error) {
	wasmBytes, err := wasmFS.ReadFile("link.wasm")
	if err != nil {
		return nil, err
	}

	r := wazero.NewRuntime(ctx)
	l := &Linker{ctx: ctx, runtime: r}

	// scriptc reports fatal errors through this import.
	if _, err := r.NewHostModuleBuilder("scriptc").
		NewFunctionBuilder().
		WithFunc(func(context.Context, api.Module, uint32, uint32) {}).
		Export("panic").
		Instantiate(ctx); err != nil {
		r.Close(ctx)
		return nil, err
	}

	if _, err := wasi_snapshot_preview1.Instantiate(ctx, r); err != nil {
		r.Close(ctx)
		return nil, err
	}

	compiled, err := r.CompileModule(ctx, wasmBytes)
	if err != nil {
		r.Close(ctx)
		return nil, err
	}

	// Reactors have no _start; call _initialize explicitly.
	mod, err := r.InstantiateModule(ctx, compiled, wazero.NewModuleConfig().WithStartFunctions())
	if err != nil {
		r.Close(ctx)
		return nil, err
	}
	l.module = mod

	export := func(name string) (api.Function, error) {
		f := mod.ExportedFunction(name)
		if f == nil {
			return nil, fmt.Errorf("missing export %s", name)
		}
		return f, nil
	}
	if l.alloc, err = export("scriptc_alloc"); err != nil { return nil, err }
	if l.free, err = export("scriptc_free"); err != nil { return nil, err }
	if l.parse, err = export("xray_link_parse"); err != nil { return nil, err }
	if l.generate, err = export("xray_link_generate"); err != nil { return nil, err }

	if _, err := mod.ExportedFunction("_initialize").Call(ctx); err != nil {
		return nil, fmt.Errorf("_initialize: %w", err)
	}
	if _, err := mod.ExportedFunction("xray_link_init").Call(ctx); err != nil {
		return nil, fmt.Errorf("xray_link_init: %w", err)
	}
	return l, nil
}

// Close releases the WebAssembly runtime and all instances.
func (l *Linker) Close(ctx context.Context) error {
	return l.runtime.Close(ctx)
}

func (l *Linker) call(fn api.Function, input string) (string, error) {	mem := l.module.Memory()
	data := []byte(input)

	in, err := l.alloc.Call(l.ctx, uint64(len(data)))
	if err != nil {
		return "", err
	}
	inPtr := uint32(in[0])
	defer l.free.Call(l.ctx, uint64(inPtr))
	if !mem.Write(inPtr, data) {
		return "", fmt.Errorf("write input")
	}

	// Two i32 slots receive (result pointer, result length).
	slotsOut, err := l.alloc.Call(l.ctx, 8)
	if err != nil {
		return "", err
	}
	slots := uint32(slotsOut[0])
	defer l.free.Call(l.ctx, uint64(slots))

	if _, err := fn.Call(l.ctx, uint64(inPtr), uint64(len(data)), uint64(slots), uint64(slots+4)); err != nil {
		return "", err
	}

	ptrBytes, ok := mem.Read(slots, 4)
	if !ok {
		return "", fmt.Errorf("read result pointer")
	}
	lenBytes, ok := mem.Read(slots+4, 4)
	if !ok {
		return "", fmt.Errorf("read result length")
	}
	out, ok := mem.Read(binary.LittleEndian.Uint32(ptrBytes), binary.LittleEndian.Uint32(lenBytes))
	if !ok {
		return "", fmt.Errorf("read result")
	}
	// Result memory belongs to the module's arena: copy it, never free it.
	return string(out), nil
}

func (l *Linker) Parse(link string) (*Envelope, error) {
	raw, err := l.call(l.parse, link)
	if err != nil {
		return nil, err
	}
	var env Envelope
	if err := json.Unmarshal([]byte(raw), &env); err != nil {
		return nil, err
	}
	return &env, nil
}

func (l *Linker) Generate(inboundJSON string) (*Envelope, error) {
	raw, err := l.call(l.generate, inboundJSON)
	if err != nil {
		return nil, err
	}
	var env Envelope
	if err := json.Unmarshal([]byte(raw), &env); err != nil {
		return nil, err
	}
	return &env, nil
}
```

Usage:

```go
linker, err := NewLinker(context.Background())
if err != nil {
	return err
}
defer linker.Close(context.Background())

env, err := linker.Parse("vless://…")
if err != nil || !env.OK {
	return fmt.Errorf("%v %s", err, env.Error)
}

fmt.Println(string(env.Data)) // outbound JSON

back, err := linker.Generate(string(env.Data))
fmt.Println(string(back.Data)) // vless://…
```

## Notes

- `scriptc_alloc(size)` returns a pointer into the module's memory; free it with
  `scriptc_free(ptr)` exactly once. Result pointers are owned by the module and
  are reset by the next call, so copy them before calling again.
- Recreate typed views of `memory.buffer` after calls that may grow memory.
- The module is a reactor (no `_start`); `wazero.NewModuleConfig().WithStartFunctions()`
  disables the automatic start call.
- A Go host can create one `Linker` and reuse it for many links. Calls are
  synchronous; guard it if several goroutines share it.
- Instantiation compiles the ~1.07 MB module and takes a few hundred
  milliseconds, so create the `Linker` once at startup rather than per request.
- The binary has no JS runtime or filesystem dependency.
