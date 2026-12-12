import { spawn } from "node:child_process";

export interface ProcessOptions {
  cwd: string;
  signal?: AbortSignal;
  timeoutMs?: number;
  outputLimit?: number;
}

/** Resource guards for trusted bundled workers, not an OS sandbox. */
export function jsonProcess(
  command: string,
  args: string[],
  input: unknown,
  options: ProcessOptions,
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    if (options.signal?.aborted) return reject(new Error("أُلغي التشغيل."));
    const env: NodeJS.ProcessEnv = {
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      WINDIR: process.env.WINDIR,
      TEMP: process.env.TEMP,
      TMP: process.env.TMP,
      LANG: "C.UTF-8",
      PYTHONUTF8: "1",
    };
    const child = spawn(command, args, {
      cwd: options.cwd,
      shell: false,
      windowsHide: true,
      env,
      stdio: ["pipe", "pipe", "pipe"],
    });
    const chunks: Buffer[] = [];
    let total = 0,
      stderr = "",
      settled = false;
    const finish = (error?: Error, result?: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onAbort);
      if (error) {
        child.kill();
        reject(error);
      } else resolve(result);
    };
    const onAbort = () => finish(new Error("أُلغي التشغيل."));
    const timer = setTimeout(
      () => finish(new Error("انتهت مهلة المكوّن (3 ثوانٍ).")),
      options.timeoutMs ?? 3000,
    );
    options.signal?.addEventListener("abort", onAbort, { once: true });
    child.stdout.on("data", (chunk: Buffer) => {
      total += chunk.length;
      if (total > (options.outputLimit ?? 65_536))
        return finish(new Error("تجاوز المكوّن حد حجم المخرجات."));
      chunks.push(chunk);
    });
    child.stderr.on("data", (chunk: Buffer) => {
      if (stderr.length < 1024)
        stderr += chunk.toString("utf8").slice(0, 1024 - stderr.length);
    });
    child.on("error", () =>
      finish(new Error("تعذّر بدء بيئة المكوّن. راجع صفحة البيئات.")),
    );
    child.stdin.on("error", () => {
      /* Exit event provides the bounded worker failure. */
    });
    child.on("close", (code) => {
      if (settled) return;
      if (code !== 0)
        return finish(
          new Error(
            `فشل المكوّن (${code ?? "signal"}): ${stderr.trim() || "لم يُعد نتيجة."}`,
          ),
        );
      try {
        finish(undefined, JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        finish(new Error("المكوّن لم يُعد JSON صالحًا."));
      }
    });
    child.stdin.end(JSON.stringify(input), "utf8");
  });
}
