import { interpretWithLocalAi } from "./local-ai.ts";
import express from "express";
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import path from "node:path";
import { analyze } from "../core/analyze.ts";
import { components, schemas } from "../core/registry.ts";
import { examples } from "../core/examples.ts";
import { root, runtimeStates } from "./runtime.ts";
import { roleDefinitions, buildRoleReports } from "./roles.ts";
import { run } from "./runner.ts";
import { previewApp } from "../build/preview.ts";
import { interpretIntent } from "../core/intent.ts";
import { createIntentDraft } from "./intent-draft.ts";

const app = express();
const port = Number(process.env.NASAQ_PORT ?? 4317);
const hosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
app.disable("x-powered-by");
app.use((req, res, next) => {
  if (!hosts.has(req.headers.host ?? ""))
    return res.status(403).json({ error: "المضيف غير مسموح." });
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  // Express routes are case-insensitive by default; guard the same route space.
  if (/^\/api(?:\/|$)/i.test(req.path)) {
    res.setHeader("Cache-Control", "no-store");
    const origin = req.headers.origin;
    if (
      origin &&
      ![`http://127.0.0.1:${port}`, `http://localhost:${port}`].includes(origin)
    )
      return res.status(403).json({ error: "طلب من مصدر خارجي مرفوض." });
    if (
      req.method === "POST" &&
      (req.headers["x-nasaq-client"] !== "local" || !req.is("application/json"))
    )
      return res.status(403).json({ error: "استخدم عميل نسق المحلي مع JSON." });
  }
  next();
});
app.use(express.json({ limit: "64kb", strict: true }));
app.get("/api/health", (_req, res) =>
  res.json({
    status: "ok",
    version: "0.1.0",
    mode: "local",
    aiConfigured: false,
    localIntentAi: "ollama-opt-in",
  }),
);
app.get("/api/meta", async (_req, res) =>
  res.json({
    components,
    schemas,
    examples,
    runtimes: await runtimeStates(),
    roles: roleDefinitions,
    aiConfigured: false,
    localIntentAi: "ollama-opt-in",
  }),
);

const validBody = (body: unknown): body is { source: string; input: unknown } =>
  !!body &&
  typeof body === "object" &&
  typeof (body as { source?: unknown }).source === "string" &&
  Object.hasOwn(body, "input");
app.post("/api/analyze", (req, res) => {
  if (!validBody(req.body))
    return res
      .status(400)
      .json({ error: "أرسل source كنص وinput كبيانات JSON." });
  const analysis = analyze(req.body.source, req.body.input);
  res.json({ analysis, roles: buildRoleReports(analysis) });
});

let activeRuns = 0;
app.post("/api/run", async (req, res) => {
  if (!validBody(req.body))
    return res
      .status(400)
      .json({ error: "أرسل source كنص وinput كبيانات JSON." });
  if (activeRuns >= 2)
    return res
      .status(429)
      .json({ error: "يوجد تشغيلان نشطان. انتظر انتهاء أحدهما." });
  activeRuns++;
  const controller = new AbortController();
  const cancel = () => {
    if (!res.writableEnded) controller.abort();
  };
  res.once("close", cancel);
  try {
    const result = await run(
      req.body.source,
      req.body.input,
      controller.signal,
    );
    if (!res.destroyed) res.json(result);
  } finally {
    activeRuns--;
    res.off("close", cancel);
  }
});
app.post("/api/apps/preview", async (req, res) => {
  try {
    res.json(await previewApp(req.body));
  } catch (error) {
    res.status(400).json({
      error:
        error instanceof SyntaxError
          ? "صيغة JSON غير صالحة."
          : error instanceof Error
            ? error.message
            : "تعذرت معاينة المواصفة.",
    });
  }
});

app.post("/api/plan", (req, res) => {
  const intent: unknown = req.body?.intent;
  if (typeof intent !== "string" || intent.length > 2000 || !intent.trim())
    return res
      .status(400)
      .json({ error: "اكتب طلبًا من حرف واحد وحتى 2000 حرف." });
  const interpretation = interpretIntent(intent);
  const example =
    interpretation.status === "supported" && interpretation.target === "flow"
      ? examples.find((item) => item.id === interpretation.exampleId)
      : null;
  if (!example)
    return res.status(422).json({
      error:
        interpretation.status !== "supported"
          ? interpretation.message
          : "افتح مصنع التطبيقات لهذا الطلب؛ لم يُغيّر مسار الربط.",
    });
  res.json({
    example,
    mode: "local-template",
    message:
      "اقتراح من قالب محلي، وليس توليدًا بنموذج. راجع المصدر والمدخلات قبل التشغيل.",
  });
});

app.post("/api/intent/draft", async (req, res) => {
  const controller = new AbortController();
  const cancel = () => {
    if (!res.writableEnded) controller.abort();
  };
  res.once("close", cancel);
  try {
    const draft = await createIntentDraft(req.body, controller.signal);
    if (!res.destroyed) res.json(draft);
  } catch (error) {
    if (!res.destroyed)
      res
        .status(400)
        .json({
          error: error instanceof Error ? error.message : "تعذرت مراجعة الطلب.",
        });
  } finally {
    res.off("close", cancel);
  }
});

app.post("/api/intent", async (req, res) => {
  const controller = new AbortController();
  const cancel = () => {
    if (!res.writableEnded) controller.abort();
  };
  res.once("close", cancel);
  try {
    if (
      !req.body ||
      Object.keys(req.body).some((key) => !["intent", "engine"].includes(key))
    )
      return res.status(400).json({ error: "أرسل نص الطلب فقط." });
    if (
      req.body.engine !== undefined &&
      !["local-rules", "local-ai"].includes(req.body.engine)
    )
      return res.status(400).json({ error: "Unsupported engine." });
    res.json(
      req.body.engine === "local-ai"
        ? await interpretWithLocalAi(req.body.intent, controller.signal)
        : interpretIntent(req.body.intent),
    );
  } catch (error) {
    res.status(400).json({
      error: error instanceof Error ? error.message : "طلب غير صالح.",
    });
  } finally {
    res.off("close", cancel);
  }
});

app.use("/api", (_req, res) =>
  res.status(404).json({ error: "مسار API غير موجود." }),
);
const production = process.argv.includes("--production");
if (production) {
  if (!existsSync(path.join(root, "dist/index.html")))
    throw new Error("شغّل npm run build أولًا.");
  app.use(express.static(path.join(root, "dist")));
  app.get("/{*path}", (_req, res) =>
    res.sendFile(path.join(root, "dist/index.html")),
  );
} else {
  const { createServer: createVite } = await import("vite");
  const vite = await createVite({
    root,
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
}
app.use(
  (
    error: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    const status = (error as { status?: number }).status;
    res.status(status === 413 ? 413 : status === 400 ? 400 : 500).json({
      error:
        status === 413
          ? "الطلب أكبر من الحد المسموح (64KB)."
          : status === 400
            ? "JSON غير صالح."
            : "تعذّر إكمال الطلب المحلي.",
    });
  },
);
const server = createServer(app);
server.listen(port, "127.0.0.1", () =>
  console.log(
    `\n  NASAQ 0.1 · Local workbench\n  http://127.0.0.1:${port}\n  Trusted bundled components · Local Ollama intent opt-in · No autonomous LLM agents\n`,
  ),
);
server.on("error", (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
