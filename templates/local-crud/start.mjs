import { readFile } from "node:fs/promises";
import { createTaskApp } from "./app.mjs";
const configuration = JSON.parse(
  await readFile(new URL("./app.config.json", import.meta.url), "utf8"),
);
const port = Number(process.env.PORT ?? 4320);
if (!Number.isInteger(port) || port < 1024 || port > 65535)
  throw new Error("PORT must be between 1024 and 65535");
const app = createTaskApp(configuration);
try {
  console.log(`Nasaq local task application: ${await app.listen(port)}/tasks`);
} catch (error) {
  await app.close();
  throw error;
}
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => {
    void app.close().then(() => {
      process.exitCode = 0;
    });
  });
