import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createTaskApp } from "./app.mjs";
import { createTaskStore } from "./store.mjs";

test("tasks persist, update and delete with Arabic text preserved", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "nasaq-task-test-"));
  let store;
  try {
    const filename = path.join(directory, "tasks.sqlite");
    store = createTaskStore(filename);
    const task = store.create({ title: "مراجعة المشروع" });
    assert.equal(task.done, false);
    store.close();
    store = createTaskStore(filename);
    assert.equal(store.get(task.id).title, "مراجعة المشروع");
    assert.equal(store.update(task.id, { done: true }).done, true);
    assert.equal(store.remove(task.id), true);
    assert.deepEqual(store.list(), []);
  } finally {
    store?.close();
    await rm(directory, { recursive: true, force: true });
  }
});
test("invalid fields and empty titles are rejected; SQL-looking text remains data", () => {
  const store = createTaskStore(":memory:");
  try {
    for (const bad of [
      { title: "  " },
      { title: "a", done: "yes" },
      { title: "a", command: "run" },
      null,
    ])
      assert.throws(() => store.create(bad));
    const title = "'); DROP TABLE tasks; --";
    assert.equal(store.create({ title }).title, title);
    assert.equal(store.list().length, 1);
  } finally {
    store.close();
  }
});
test("HTTP API enforces local clients, validates data and serves the real frontend", async () => {
  const app = createTaskApp({ database: ":memory:" });
  const base = await app.listen();
  const headers = {
    "Content-Type": "application/json",
    "X-Nasaq-Client": "local",
  };
  try {
    assert.equal(
      (
        await fetch(base + "/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: '{"title":"x"}',
        })
      ).status,
      403,
    );
    const created = await fetch(base + "/api/tasks", {
      method: "POST",
      headers,
      body: JSON.stringify({ title: "مهمة" }),
    });
    assert.equal(created.status, 201);
    const task = await created.json();
    const changed = await fetch(base + `/api/tasks/${task.id}`, {
      method: "PUT",
      headers,
      body: JSON.stringify({ title: "عنوان جديد", done: true }),
    });
    assert.equal((await changed.json()).done, true);
    assert.equal(
      (
        await fetch(base + "/api/tasks", {
          headers: { Origin: "https://untrusted.example" },
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await fetch(base + "/API/tasks", {
          method: "POST",
          headers,
          body: '{"title":"x"}',
        })
      ).status,
      404,
    );
    assert.equal(
      (await fetch(base + "/tasks")).headers.get("content-type"),
      "text/html; charset=utf-8",
    );
    const removed = await fetch(base + `/api/tasks/${task.id}`, {
      method: "DELETE",
      headers,
    });
    assert.equal(removed.status, 200);
    assert.deepEqual(await (await fetch(base + "/api/tasks")).json(), []);
  } finally {
    await app.close();
  }
});
