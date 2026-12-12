const $ = (selector) => document.querySelector(selector);
const status = $("#status"),
  error = $("#error");
let locale = "ar";
const labels = {
  ar: {
    edit: "تعديل",
    remove: "حذف",
    save: "حفظ",
    cancel: "إلغاء",
    completed: "تم إنجاز",
    mark: "تغيير حالة",
    empty: "لا توجد مهام بعد. أضف أول مهمة.",
    saved: "حُفظ التغيير.",
    failed: "تعذّر إكمال الطلب. تحقق من تشغيل التطبيق وأعد المحاولة.",
    invalid: "اكتب عنوانًا غير فارغ وحتى 200 حرف.",
  },
  en: {
    edit: "Edit",
    remove: "Delete",
    save: "Save",
    cancel: "Cancel",
    completed: "Completed",
    mark: "Toggle",
    empty: "No tasks yet. Add your first task.",
    saved: "Change saved.",
    failed: "Request failed. Check the local app and try again.",
    invalid: "Enter a non-empty title up to 200 characters.",
  },
};
const text = (key) => labels[locale][key];
async function api(path, method = "GET", body) {
  const response = await fetch(path, {
    method,
    headers:
      method === "GET"
        ? undefined
        : { "Content-Type": "application/json", "X-Nasaq-Client": "local" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const value = await response.json();
  if (!response.ok) throw new Error(value.error);
  return value;
}
function button(label, action) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = label;
  element.addEventListener("click", action);
  return element;
}
function announce(message) {
  status.textContent = "";
  requestAnimationFrame(() => {
    status.textContent = message;
  });
}
function showError() {
  error.textContent = text("failed");
}
async function mutate(path, method, body) {
  error.textContent = "";
  await api(path, method, body);
  await refresh();
  announce(text("saved"));
}
async function refresh() {
  const tasks = await api("/api/tasks");
  const list = $("#tasks");
  list.replaceChildren();
  $("#count").textContent = String(tasks.length);
  $("#empty").hidden = tasks.length > 0;
  $("#empty").textContent = text("empty");
  for (const task of tasks) {
    const row = document.createElement("li");
    row.dataset.id = String(task.id);
    const check = document.createElement("input");
    check.type = "checkbox";
    check.checked = task.done;
    check.setAttribute("aria-label", `${text("mark")}: ${task.title}`);
    check.addEventListener("change", async () => {
      check.disabled = true;
      try {
        await mutate(`/api/tasks/${task.id}`, "PUT", { done: check.checked });
        Array.from($("#tasks").children)
          .find((item) => item.dataset.id === String(task.id))
          ?.querySelector("input[type=checkbox]")
          ?.focus();
      } catch {
        check.checked = !check.checked;
        check.disabled = false;
        check.focus();
        showError();
      }
    });
    const title = document.createElement("span");
    title.className = task.done ? "task-text done" : "task-text";
    title.textContent = task.title;
    const actions = document.createElement("div");
    actions.className = "actions";
    const remove = button(text("remove"), async () => {
      remove.disabled = true;
      try {
        await mutate(`/api/tasks/${task.id}`, "DELETE");
        $("#task-title").focus();
      } catch {
        remove.disabled = false;
        showError();
      }
    });
    remove.setAttribute("aria-label", `${text("remove")}: ${task.title}`);
    const edit = button(text("edit"), () => {
      const field = document.createElement("input");
      field.value = task.title;
      field.maxLength = 200;
      field.setAttribute("aria-label", `${text("edit")}: ${task.title}`);
      const form = document.createElement("form");
      form.className = "edit-form";
      const save = document.createElement("button");
      save.type = "submit";
      save.textContent = text("save");
      const cancel = button(text("cancel"), () => {
        row.replaceChildren(check, title, actions);
        edit.focus();
      });
      form.append(field, save, cancel);
      row.replaceChildren(form);
      field.focus();
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!field.value.trim()) {
          error.textContent = text("invalid");
          field.focus();
          return;
        }
        save.disabled = true;
        try {
          await mutate(`/api/tasks/${task.id}`, "PUT", { title: field.value });
          $("#task-title").focus();
        } catch {
          save.disabled = false;
          showError();
        }
      });
    });
    edit.setAttribute("aria-label", `${text("edit")}: ${task.title}`);
    actions.append(edit, remove);
    row.append(check, title, actions);
    list.append(row);
  }
}
$("#create-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const field = $("#task-title"),
    submit = $("#add-button");
  error.textContent = "";
  if (!field.value.trim()) {
    error.textContent = text("invalid");
    field.focus();
    return;
  }
  submit.disabled = true;
  try {
    await mutate("/api/tasks", "POST", { title: field.value });
    field.value = "";
    field.focus();
  } catch {
    showError();
  } finally {
    submit.disabled = false;
  }
});
try {
  const config = await api("/api/config");
  locale = config.locale;
  document.documentElement.lang = locale;
  document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
  document.title = config.title;
  $("#app-title").textContent = config.title;
  if (locale === "en") {
    $("#intro").textContent =
      "A simple space to organize your day. Tasks stay on this device.";
    $("#title-label").textContent = "New task";
    $("#task-title").placeholder = "What would you like to finish?";
    $("#add-button").textContent = "Add task";
    $("#list-title").textContent = "Tasks";
    $("#footer").textContent =
      "Local SQLite storage · No accounts or cloud sync";
  }
  await refresh();
} catch {
  showError();
}
