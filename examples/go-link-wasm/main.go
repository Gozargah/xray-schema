// Command go-link-wasm loads the scriptc-built link reactor with wazero,
// parses a sharing link and generates it back.
package main

import (
	"context"
	"encoding/binary"
	"encoding/json"
	"flag"
	"fmt"
	"os"

	"github.com/tetratelabs/wazero"
	"github.com/tetratelabs/wazero/api"
	"github.com/tetratelabs/wazero/imports/wasi_snapshot_preview1"
)

// Envelope is the JSON shape returned by xray_link_parse/generate.
type Envelope struct {
	OK    bool            `json:"ok"`
	Data  json.RawMessage `json:"data"`
	Error string          `json:"error"`
}

// Linker owns one instantiated WASI reactor.
type Linker struct {
	ctx         context.Context
	runtime     wazero.Runtime
	module      api.Module
	alloc       api.Function
	free        api.Function
	parse       api.Function
	generate    api.Function
	panicDetail string
}

// NewLinker reads a wasm file and initializes the reactor.
func NewLinker(ctx context.Context, wasmPath string) (*Linker, error) {
	wasmBytes, err := os.ReadFile(wasmPath)
	if err != nil {
		return nil, err
	}

	r := wazero.NewRuntime(ctx)
	l := &Linker{ctx: ctx, runtime: r}

	// scriptc reports a fatal error through this import before trapping.
	_, err = r.NewHostModuleBuilder("scriptc").
		NewFunctionBuilder().
		WithFunc(func(_ context.Context, m api.Module, ptr, length uint32) {
			if b, ok := m.Memory().Read(ptr, length); ok {
				l.panicDetail = string(b)
			}
		}).
		Export("panic").
		Instantiate(ctx)
	if err != nil {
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

	// A reactor has no _start; call _initialize ourselves below.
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
	if l.alloc, err = export("scriptc_alloc"); err != nil {
		return nil, err
	}
	if l.free, err = export("scriptc_free"); err != nil {
		return nil, err
	}
	if l.parse, err = export("xray_link_parse"); err != nil {
		return nil, err
	}
	if l.generate, err = export("xray_link_generate"); err != nil {
		return nil, err
	}

	if _, err := mod.ExportedFunction("_initialize").Call(ctx); err != nil {
		return nil, fmt.Errorf("_initialize: %w", err)
	}
	if _, err := mod.ExportedFunction("xray_link_init").Call(ctx); err != nil {
		return nil, fmt.Errorf("xray_link_init: %w", err)
	}
	return l, nil
}

// Close releases the runtime and all its modules.
func (l *Linker) Close(ctx context.Context) error {
	return l.runtime.Close(ctx)
}

func (l *Linker) call(fn api.Function, input string) (string, error) {
	mem := l.module.Memory()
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
		if l.panicDetail != "" {
			return "", fmt.Errorf("wasm panic: %s", l.panicDetail)
		}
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

// Parse turns a sharing link into an outbound JSON envelope.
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

// Generate turns inbound (or outbound) JSON into a sharing link envelope.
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

func main() {
	wasmPath := flag.String("wasm", "link.wasm", "path to the scriptc-built reactor")
	link := flag.String("link", "vless://11111111-2222-3333-4444-555555555555@example.com:443?security=tls&type=ws&path=%2Fws&sni=example.com#Go", "sharing link to parse")
	flag.Parse()

	ctx := context.Background()
	linker, err := NewLinker(ctx, *wasmPath)
	if err != nil {
		panic(err)
	}
	defer linker.Close(ctx)

	parsed, err := linker.Parse(*link)
	if err != nil {
		panic(err)
	}
	if !parsed.OK {
		panic(parsed.Error)
	}
	fmt.Println("outbound:", string(parsed.Data))

	generated, err := linker.Generate(string(parsed.Data))
	if err != nil {
		panic(err)
	}
	if !generated.OK {
		panic(generated.Error)
	}
	var generatedLink string
	if err := json.Unmarshal(generated.Data, &generatedLink); err != nil {
		panic(err)
	}
	fmt.Println("link:    ", generatedLink)
}
