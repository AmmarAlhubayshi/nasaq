import { Worker } from "node:worker_threads";
/** Validate bounded import-free core WASM before instantiation. Not a general OS sandbox. */
export function validateWasm(bytes: Uint8Array) {
  if (
    bytes.length > 65536 ||
    bytes.length < 8 ||
    !Buffer.from(bytes.slice(0, 8)).equals(
      Buffer.from([0, 97, 115, 109, 1, 0, 0, 0]),
    )
  )
    throw new Error("Invalid bounded WASM module");
  let cursor = 8;
  const read = () => {
    let value = 0;
    for (let shift = 0; shift <= 28; shift += 7) {
      if (cursor >= bytes.length) throw new Error("Truncated WASM");
      const byte = bytes[cursor++];
      if (shift === 28 && byte > 15) throw new Error("Invalid WASM length");
      value += (byte & 127) * 2 ** shift;
      if (!(byte & 128)) return value;
    }
    throw new Error("Invalid WASM integer");
  };
  while (cursor < bytes.length) {
    const id = bytes[cursor++],
      size = read(),
      end = cursor + size;
    if (end > bytes.length) throw new Error("Truncated WASM section");
    if (id === 2 && read() !== 0) throw new Error("WASM imports are forbidden");
    if (id === 4 || id === 5) {
      const count = read();
      if (count > 1) throw new Error("Too many WASM memories or tables");
      if (count === 1) {
        if (id === 4 && bytes[cursor++] !== 0x70)
          throw new Error("Unsupported WASM table");
        const flags = read();
        if (flags !== 1)
          throw new Error("Explicit WASM memory/table maximum required");
        const min = read(),
          max = read(),
          limit = id === 5 ? 16 : 1024;
        if (min > max || max > limit)
          throw new Error("WASM resource limit exceeded");
      }
      if (cursor !== end) throw new Error("Invalid WASM limits section");
    }
    if (cursor > end) throw new Error("Invalid WASM section");
    cursor = end;
  }
}
export function executeWasm(
  bytes: Uint8Array,
  method: string,
  value: number,
  options: { signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<{ value: number }> {
  validateWasm(bytes);
  if (!Number.isFinite(value) || Math.abs(value) > 1e9)
    throw new Error("Invalid numeric input");
  return new Promise((resolve, reject) => {
    if (options.signal?.aborted) {
      reject(new Error("WASM cancelled"));
      return;
    }
    const worker = new Worker(new URL("./wasm-worker.mjs", import.meta.url), {
      workerData: { bytes, method, value },
      execArgv: [],
      resourceLimits: { maxOldGenerationSizeMb: 16, stackSizeMb: 1 },
    });
    let settled = false;
    const finish = (error?: Error, result?: { value: number }) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", cancel);
      void worker.terminate();
      if (error) reject(error);
      else resolve(result!);
    };
    const cancel = () => finish(new Error("WASM cancelled"));
    const timer = setTimeout(
      () => finish(new Error("WASM deadline exceeded")),
      options.timeoutMs ?? 1000,
    );
    options.signal?.addEventListener("abort", cancel, { once: true });
    worker.on("message", (result) => {
      if (
        result.error ||
        typeof result.value !== "number" ||
        !Number.isFinite(result.value) ||
        Math.abs(result.value) > 1e9
      )
        finish(new Error("WASM contract failure"));
      else finish(undefined, { value: result.value });
    });
    worker.on("error", () => finish(new Error("WASM worker failed")));
    worker.on("exit", () => {
      if (!settled) finish(new Error("WASM worker exited without output"));
    });
  });
}
