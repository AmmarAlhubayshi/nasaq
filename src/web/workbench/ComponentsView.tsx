import { Braces, Plus, RefreshCw } from "lucide-react";
import type { Language } from "../../core/types.ts";
import { languageNames } from "../../core/registry.ts";
import { languages, type Meta } from "./model.ts";
import { LanguageMark, Status } from "./Presentation.tsx";

export function ComponentsView({ meta, filter, setFilter, load }: { meta: Pick<Meta, "runtimes" | "components" | "schemas"> | null; filter: Language | "all"; setFilter: (value: Language | "all") => void; load: () => Promise<void> }) {
  return (
    <>
      <section className="runtimes-section">
        <div className="section-heading">
          <h2>بيئات التشغيل</h2>
          <button className="text-button" onClick={() => void load()}>
            <RefreshCw size={14} />
            تحديث الحالات
          </button>
        </div>
        <div className="runtime-grid">
          {meta?.runtimes.map((runtime) => (
            <div className="runtime-item" key={runtime.language}>
              <LanguageMark language={runtime.language} />
              <div>
                <strong dir="ltr">
                  {languageNames[runtime.language]}
                </strong>
                <p dir="auto">{runtime.detail}</p>
              </div>
              <Status state={runtime.available ? "ok" : "warning"}>
                {runtime.available ? "جاهز" : "غير جاهز"}
              </Status>
            </div>
          ))}
        </div>
      </section>
      <div className="section-heading component-heading">
        <h2>المكونات الموثوقة</h2>
        <label className="filter-label">
          اللغة
          <select
            value={filter}
            onChange={(event) =>
              setFilter(event.target.value as Language | "all")
            }
          >
            <option value="all">كل اللغات</option>
            {languages.map((language) => (
              <option value={language} key={language}>
                {languageNames[language]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="component-table-wrap">
        <table className="component-table">
          <thead>
            <tr>
              <th>المكوّن</th>
              <th>اللغة</th>
              <th>عقد الربط</th>
              <th>النقل</th>
            </tr>
          </thead>
          <tbody>
            {meta?.components
              .filter(
                (item) => filter === "all" || item.language === filter,
              )
              .map((component) => (
                <tr key={component.id}>
                  <td>
                    <strong>{component.name}</strong>
                    <small dir="ltr">
                      {component.id}@{component.version} ·{" "}
                      {component.method}()
                    </small>
                    <p>{component.description}</p>
                  </td>
                  <td>
                    <LanguageMark language={component.language} />
                  </td>
                  <td>
                    <code dir="ltr">
                      {component.input}@{component.inputVersion} →{" "}
                      {component.output}@{component.outputVersion}
                    </code>
                  </td>
                  <td>
                    <span className="quiet-badge">
                      {component.transport === "wasm-worker"
                        ? "WASM · بلا استيرادات"
                        : component.transport === "in-process"
                          ? "داخل العملية"
                          : "JSON · عملية مستقلة"}
                    </span>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <h2 className="contracts-title">تعريفات العقود</h2>
      <div className="contracts-grid">
        {Object.entries(meta?.schemas ?? {}).map(([name, schema]) => (
          <details key={name}>
            <summary>
              <Braces size={16} />
              <code>{name}</code>
              <Plus size={15} />
            </summary>
            <pre dir="ltr">{JSON.stringify(schema, null, 2)}</pre>
          </details>
        ))}
      </div>
    </>
  );
}
