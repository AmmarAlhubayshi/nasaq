import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";

export class InputError extends Error {}

export function validateTaskPatch(value, creating = false) {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new InputError("Expected a JSON object");
  const keys = Object.keys(value);
  if (!keys.length || keys.some((key) => !["title", "done"].includes(key)))
    throw new InputError("Only title and done are supported");
  if (creating && !Object.hasOwn(value, "title"))
    throw new InputError("A title is required");
  const patch = {};
  if (Object.hasOwn(value, "title")) {
    if (
      typeof value.title !== "string" ||
      !value.title.trim() ||
      value.title.trim().length > 200 ||
      /[\u0000-\u001f\u007f]/.test(value.title)
    )
      throw new InputError("Title must contain 1–200 visible characters");
    patch.title = value.title.trim();
  }
  if (Object.hasOwn(value, "done")) {
    if (typeof value.done !== "boolean")
      throw new InputError("done must be a boolean");
    patch.done = value.done;
  }
  return patch;
}

export function createTaskStore(filename) {
  if (filename !== ":memory:")
    mkdirSync(path.dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec(
    "PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0 CHECK(done IN (0,1)))",
  );
  const fromRow = (row) =>
    row ? { id: row.id, title: row.title, done: Boolean(row.done) } : null;
  return {
    list() {
      return db
        .prepare("SELECT id,title,done FROM tasks ORDER BY id DESC LIMIT 1000")
        .all()
        .map(fromRow);
    },
    get(id) {
      return fromRow(
        db.prepare("SELECT id,title,done FROM tasks WHERE id = ?").get(id),
      );
    },
    create(input) {
      const patch = validateTaskPatch(input, true);
      if (db.prepare("SELECT count(*) AS total FROM tasks").get().total >= 1000)
        throw new InputError("Task limit reached (1000)");
      const result = db
        .prepare("INSERT INTO tasks(title,done) VALUES (?,?)")
        .run(patch.title, patch.done ? 1 : 0);
      return this.get(Number(result.lastInsertRowid));
    },
    update(id, input) {
      const patch = validateTaskPatch(input);
      const existing = this.get(id);
      if (!existing) return null;
      db.prepare("UPDATE tasks SET title = ?, done = ? WHERE id = ?").run(
        patch.title ?? existing.title,
        (patch.done ?? existing.done) ? 1 : 0,
        id,
      );
      return this.get(id);
    },
    remove(id) {
      return db.prepare("DELETE FROM tasks WHERE id = ?").run(id).changes > 0;
    },
    close() {
      db.close();
    },
  };
}
