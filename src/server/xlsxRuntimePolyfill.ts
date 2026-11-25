/**
 * Node.js API Runtime Polyfills for `xlsx` in Cloudflare Workers & Edge/Node Runtimes
 *
 * Ensures global `Buffer`, `process`, and `global` references expected by `xlsx`
 * are always initialized when running under Cloudflare Workers (`nodejs_compat`),
 * Vercel Node, or local tsx/Express servers.
 */
import { Buffer as NodeBuffer } from "node:buffer";
import nodeProcess from "node:process";

let polyfillsInitialized = false;

export function ensureXlsxNodePolyfills(): void {
  if (polyfillsInitialized) return;
  polyfillsInitialized = true;

  const g = globalThis as Record<string, unknown>;

  if (typeof g.global === "undefined") {
    g.global = globalThis;
  }

  if (typeof g.Buffer === "undefined" && typeof NodeBuffer !== "undefined") {
    g.Buffer = NodeBuffer;
  }

  if (typeof g.process === "undefined") {
    g.process =
      typeof nodeProcess !== "undefined"
        ? nodeProcess
        : {
            env: {},
            version: "v20.0.0",
            versions: { node: "20.0.0" },
            platform: "linux",
            nextTick: (fn: (...args: unknown[]) => void, ...args: unknown[]) =>
              Promise.resolve().then(() => fn(...args)),
          };
  }
}

/**
 * Converts `xlsx` write output (`type: "array"` or `"buffer"`) into a portable Uint8Array
 * compatible with both Cloudflare Workers `Response` bodies and Node.js Express responses.
 */
export function toXlsxUint8Array(raw: unknown): Uint8Array {
  if (raw instanceof Uint8Array) {
    return raw;
  }
  if (raw instanceof ArrayBuffer) {
    return new Uint8Array(raw);
  }
  if (ArrayBuffer.isView(raw)) {
    return new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
  }
  if (Array.isArray(raw)) {
    return Uint8Array.from(raw as number[]);
  }
  throw new Error("Unsupported workbook binary output format");
}

// Run immediately on module import so any subsequent `xlsx` calls have polyfills ready
ensureXlsxNodePolyfills();
