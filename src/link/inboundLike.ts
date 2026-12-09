/**
 * Structural view of the object accepted by link generators.
 *
 * The generators only read a handful of fields and have always accepted
 * parsed outbounds as well as inbounds (see the round-trip tests). Keeping
 * this shape permissive also lets the WASM boundary accept plain JSON
 * without validating it against the full inbound union.
 */
export interface InboundLike {
  protocol?: string;
  listen?: string;
  port?: string | number;
  settings?: Record<string, unknown>;
  streamSettings?: Record<string, unknown>;
  tag?: string;
}
