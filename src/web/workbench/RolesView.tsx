import { Users } from "lucide-react";
import type { RoleReport } from "../../core/types.ts";
import type { Meta } from "./model.ts";
import { Status } from "./Presentation.tsx";

export function RolesView({ meta, roles }: { meta: Pick<Meta, "roles"> | null; roles: RoleReport[] | null }) {
  return (
    <>
      <div className="banner">
        <Users size={19} />
        <span>
          <strong>وضع الفحوص المحلية</strong> — الأدوار الثمانية معرّفة،
          وفهم AI المحلي الاختياري في المصنع منفصل عنها. الحالات أدناه
          ناتجة عن فحوص حتمية وليست أحكام وكلاء مستقلين.
        </span>
      </div>
      <section className="role-list">
        {(meta?.roles ?? []).map((role, index) => {
          const report = roles?.find((item) => item.id === role.id);
          return (
            <article key={role.id} className="role-row">
              <span className="role-number mono">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className="role-description">
                <h2>{role.name}</h2>
                <p>{role.description}</p>
                <small>
                  {report?.detail ??
                    "نفّذ فحص العقود أو شغّل المسار لعرض التقرير المرتبط بالنسخة الحالية."}
                </small>
              </div>
              <Status
                state={
                  report?.status === "passed"
                    ? "ok"
                    : report?.status === "blocked"
                      ? "error"
                      : "warning"
                }
              >
                {report?.status === "passed"
                  ? "اجتاز الفحص"
                  : report?.status === "blocked"
                    ? "متوقف"
                    : report
                      ? "محدود"
                      : "لم يُفحص"}
              </Status>
              <span className="quiet-badge">محلي</span>
            </article>
          );
        })}
      </section>
    </>
  );
}
