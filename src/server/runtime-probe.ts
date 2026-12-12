import { spawn } from "node:child_process";

/** A shared asynchronous probe keeps metadata requests from blocking the HTTP loop. */
export function createRuntimeProbe(
  command: string,
  args: string[],
  timeoutMs = 2000,
) {
  let cached: { value: boolean; checkedAt: number } | null = null;
  let pending: Promise<boolean> | null = null;
  return () => {
    if (cached && Date.now() - cached.checkedAt < 10_000)
      return Promise.resolve(cached.value);
    if (pending) return pending;
    pending = new Promise<boolean>((resolve) => {
      let done = false;
      const child = spawn(command, args, {
        stdio: "ignore",
        windowsHide: true,
        shell: false,
      });
      const finish = (value: boolean) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        cached = { value, checkedAt: Date.now() };
        resolve(value);
      };
      const timer = setTimeout(() => {
        child.kill();
        finish(false);
      }, timeoutMs);
      child.once("error", () => finish(false));
      child.once("exit", (code) => finish(code === 0));
    }).finally(() => {
      pending = null;
    });
    return pending;
  };
}
