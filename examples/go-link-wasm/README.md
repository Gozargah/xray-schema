# Go host example

Loads the scriptc-built reactor (`dist/link.wasm`) with
[wazero](https://github.com/tetratelabs/wazero). No cgo, no JavaScript runtime.

```sh
# from the repository root
pnpm wasm
cp dist/link.wasm examples/go-link-wasm/link.wasm
cd examples/go-link-wasm
go run . -link 'vless://…'
```

The same `Linker` type is shown in
[`src/link/wasm/README.md`](../../src/link/wasm/README.md).
