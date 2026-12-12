import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createTaskStore, InputError } from "./store.mjs";

const directory = path.dirname(fileURLToPath(import.meta.url));
const assets = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/tasks", ["index.html", "text/html; charset=utf-8"]],
  ["/client.js", ["client.js", "text/javascript; charset=utf-8"]],
  ["/style.css", ["style.css", "text/css; charset=utf-8"]],
]);

async function readJson(req) {
  let bytes = 0;
  const chunks = [];
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > 8192) throw new InputError("Request exceeds 8KB");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new InputError("Invalid JSON");
  }
}

export function createTaskApp({
  database = path.join(directory, "data/tasks.sqlite"),
  title = "مهامي",
  locale = "ar",
} = {}) {
  if (
    !["ar", "en"].includes(locale) ||
    typeof title !== "string" ||
    !title.trim() ||
    title.length > 80
  )
    throw new InputError("Invalid application configuration");
  const store = createTaskStore(database);
  const server = createServer(async (req, res) => {
    const send = (status, value) => {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
      });
      res.end(JSON.stringify(value));
    };
    try {
      const port = server.address()?.port;
      if (
        ![`127.0.0.1:${port}`, `localhost:${port}`].includes(req.headers.host)
      )
        return send(403, { error: "Host rejected" });
      const origin = req.headers.origin;
      if (
        origin &&
        ![`http://127.0.0.1:${port}`, `http://localhost:${port}`].includes(
          origin,
        )
      )
        return send(403, { error: "Origin rejected" });
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader("Cache-Control", "no-store");
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      );
      const pathname = new URL(req.url, "http://127.0.0.1").pathname;
      if (pathname === "/api/config" && req.method === "GET")
        return send(200, { title, locale, mode: "local-only", auth: false });
      if (pathname.startsWith("/api/")) {
        if (!["GET", "POST", "PUT", "DELETE"].includes(req.method))
          return send(405, { error: "Method rejected" });
        if (
          req.method !== "GET" &&
          (req.headers["x-nasaq-client"] !== "local" ||
            !/^application\/json(?:\s*;|$)/i.test(
              req.headers["content-type"] ?? "",
            ))
        )
          return send(403, { error: "Local JSON client header required" });
        if (pathname === "/api/tasks") {
          if (req.method === "GET") return send(200, store.list());
          if (req.method === "POST")
            return send(201, store.create(await readJson(req)));
          return send(405, { error: "Method rejected" });
        }
        const item = /^\/api\/tasks\/([1-9]\d*)$/.exec(pathname);
        if (item) {
          const id = Number(item[1]);
          if (!Number.isSafeInteger(id))
            return send(400, { error: "Invalid task ID" });
          if (req.method === "PUT") {
            const task = store.update(id, await readJson(req));
            return send(task ? 200 : 404, task ?? { error: "Task not found" });
          }
          if (req.method === "DELETE")
            return store.remove(id)
              ? send(200, { deleted: true })
              : send(404, { error: "Task not found" });
          return send(405, { error: "Method rejected" });
        }
        return send(404, { error: "Unknown API route" });
      }
      const asset = assets.get(pathname);
      if (asset && req.method === "GET") {
        const data = await readFile(path.join(directory, "public", asset[0]));
        res.writeHead(200, { "Content-Type": asset[1] });
        res.end(data);
        return;
      }
      send(404, { error: "Not found" });
    } catch (error) {
      if (!res.destroyed && !res.writableEnded)
        send(error instanceof InputError ? 400 : 500, {
          error:
            error instanceof InputError
              ? error.message
              : "Local request failed",
        });
    }
  });
  return {
    store,
    server,
    listen(port = 0) {
      return new Promise((resolve, reject) => {
        const failed = (error) => {
          server.off("listening", ready);
          reject(error);
        };
        const ready = () => {
          server.off("error", failed);
          resolve(`http://127.0.0.1:${server.address().port}`);
        };
        server.once("error", failed);
        server.once("listening", ready);
        server.listen(port, "127.0.0.1");
      });
    },
    async close() {
      if (server.listening)
        await new Promise((resolve, reject) =>
          server.close((error) => (error ? reject(error) : resolve())),
        );
      store.close();
    },
  };
}
