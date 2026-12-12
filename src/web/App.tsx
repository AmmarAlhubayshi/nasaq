import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, ArrowUpLeft, BookOpen, Boxes, Braces, ChevronDown, Code2,
  Download, FileCode2, FolderOpen, GitBranch, Globe2, Layers3,
  LoaderCircle, Menu, Play, RefreshCw, Search, ShieldCheck, Users,
  Workflow, X, XCircle,
} from "lucide-react";
import { checkEditorInput } from "../editor/analysis.ts";
import { useSourceAnalysis } from "./useSourceAnalysis.ts";
import { examples as defaults } from "../core/examples.ts";
import { languageNames } from "../core/registry.ts";
import type {
  Analysis,
  Language,
  RoleReport,
  RunResult,
} from "../core/types.ts";
import { api } from "./api.ts";
import { VoiceInput } from "./VoiceInput.tsx";
import { AppBuilder } from "./AppBuilder.tsx";

import { EditorPanel } from "./workbench/EditorPanel.tsx";
import { FlowPanel } from "./workbench/FlowPanel.tsx";
import { ResultsPanel } from "./workbench/ResultsPanel.tsx";
import { RolesView } from "./workbench/RolesView.tsx";
import { ComponentsView } from "./workbench/ComponentsView.tsx";
import { SecurityView } from "./workbench/SecurityView.tsx";
import { GuideView } from "./workbench/GuideView.tsx";
import { LanguageMark, Status } from "./workbench/Presentation.tsx";
import {
  languages, viewTitles, type View, type Meta, type Busy,
  type EditorTab, type ResultTab,
} from "./workbench/model.ts";

const draftKey = "nasaq:draft:v1";

function initialDraft() {
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey) ?? "null");
    if (
      saved &&
      typeof saved.source === "string" &&
      saved.source.length <= 32_768 &&
      typeof saved.input === "string" &&
      saved.input.length <= 32_768
    )
      return saved as { source: string; input: string; exampleId: string };
  } catch {
    /* A corrupt browser draft must not prevent opening the workbench. */
  }
  return {
    source: defaults[1].source,
    input: JSON.stringify(defaults[1].input, null, 2),
    exampleId: defaults[1].id,
  };
}

function Logo() {
  return (
    <div className="brand">
      <svg
        width="36"
        height="36"
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M9 8v20M18 8v20M27 8v20M9 12l18 12M9 24l18-12"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx="9" cy="12" r="3" fill="currentColor" />
        <circle cx="27" cy="24" r="3" fill="currentColor" />
      </svg>
      <span>
        نسق
        <small>
          NASA<span className="brand-q">Q</span>
        </small>
      </span>
    </div>
  );
}

export function App() {
  const [draft] = useState(initialDraft);
  const [source, setSource] = useState(draft.source);
  const [inputText, setInputText] = useState(draft.input);
  const [exampleId, setExampleId] = useState(draft.exampleId);
  const [view, setView] = useState<View>("workspace");
  const [mobileNav, setMobileNav] = useState(false);
  const [isMobile, setIsMobile] = useState(
    () => window.matchMedia("(max-width: 640px)").matches,
  );
  const [meta, setMeta] = useState<Meta | null>(null);
  const [connectionError, setConnectionError] = useState("");
  const [message, setMessage] = useState("");
  const [intent, setIntent] = useState("");
  const [proposal, setProposal] = useState<{
    example: (typeof defaults)[number];
    message: string;
  } | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [editorTab, setEditorTab] = useState<EditorTab>("source");
  const [resultTab, setResultTab] = useState<ResultTab>("output");
  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [runSnapshot, setRunSnapshot] = useState("");
  const [verification, setVerification] = useState<{
    roles: RoleReport[];
    snapshot: string;
  } | null>(null);
  const [history, setHistory] = useState<
    Array<{ source: string; input: string; exampleId: string }>
  >([]);
  const [resetConfirm, setResetConfirm] = useState(false);
  const [filter, setFilter] = useState<Language | "all">("all");
  const [fileSearch, setFileSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);
  const drawerWasOpen = useRef(false);
  const matchingExamples = defaults.filter((example) =>
    `${example.name} ${example.id} ${example.description}`
      .toLowerCase()
      .includes(fileSearch.trim().toLowerCase()),
  );

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      const element = event.target as HTMLElement | null;
      if (
        event.key.toLowerCase() === "k" &&
        (event.ctrlKey || event.metaKey) &&
        !element?.closest("input,textarea,[contenteditable=true]")
      ) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  const load = async () => {
    setConnectionError("");
    try {
      setMeta(await api<Meta>("meta"));
    } catch (error) {
      setConnectionError((error as Error).message);
    }
  };
  useEffect(() => {
    void load();
    return () => request.current?.abort();
  }, []);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 640px)");
    const change = () => {
      setIsMobile(media.matches);
      if (!media.matches) setMobileNav(false);
    };
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    if (isMobile && mobileNav)
      sidebarRef.current
        ?.querySelector<HTMLButtonElement>(".mobile-close")
        ?.focus();
    else if (isMobile && drawerWasOpen.current) menuRef.current?.focus();
    drawerWasOpen.current = mobileNav;
  }, [isMobile, mobileNav]);
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(
          draftKey,
          JSON.stringify({ source, input: inputText, exampleId }),
        );
      } catch {
        setMessage("تعذّر حفظ المسودة في المتصفح. صدّرها للاحتفاظ بها.");
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [source, inputText, exampleId]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 8000);
    return () => clearTimeout(timer);
  }, [message]);

  const parsedInput = useMemo(() => {
    try {
      return { value: JSON.parse(inputText), error: "" };
    } catch {
      return {
        value: undefined,
        error:
          "بيانات الإدخال ليست JSON صالحًا. راجع الأقواس وعلامات الاقتباس.",
      };
    }
  }, [inputText]);
  const sourceAnalysis = useSourceAnalysis(source);
  const analyzing = !sourceAnalysis.snapshot && !sourceAnalysis.failed;
  const analysis: Analysis = useMemo(() => sourceAnalysis.snapshot
    ? checkEditorInput(sourceAnalysis.snapshot, parsedInput.value)
    : { valid: false, program: null, steps: [], outputType: null, diagnostics: sourceAnalysis.failed
      ? [{ severity: "error", line: 1, code: "EDITOR_ANALYSIS_FAILED", message: "تعذّر تحليل المصدر. أعد التحليل من شريط المحرر." }] : [] },
  [sourceAnalysis.snapshot, sourceAnalysis.failed, parsedInput.value]);
  const snapshot = JSON.stringify({ source, inputText });
  const stale = !!runResult && runSnapshot !== snapshot;
  const roles =
    !stale && runResult
      ? runResult.roles
      : verification?.snapshot === snapshot
        ? verification.roles
        : null;
  const errors =
    analysis.diagnostics.filter((item) => item.severity === "error").length +
    (parsedInput.error ? 1 : 0);
  const unavailable = analysis.steps.filter(
    (step) =>
      !meta?.runtimes.find(
        (runtime) => runtime.language === step.component.language,
      )?.available,
  );
  const connected = !!meta && !connectionError;
  const canRun =
    connected && analysis.valid && !parsedInput.error && !unavailable.length;

  const remember = () =>
    setHistory((items) => [
      ...items.slice(-9),
      { source, input: inputText, exampleId },
    ]);
  const applyExample = (example: (typeof defaults)[number]) => {
    remember();
    setSource(example.source);
    setInputText(JSON.stringify(example.input, null, 2));
    setExampleId(example.id);
    setProposal(null);
    setResetConfirm(false);
    setEditorTab("source");
  };
  const undo = () => {
    const previous = history.at(-1);
    if (!previous) return;
    setSource(previous.source);
    setInputText(previous.input);
    setExampleId(previous.exampleId);
    setHistory((items) => items.slice(0, -1));
    setMessage(
      "استُعيدت المسودة السابقة. نتائج التشغيل السابقة لا تنطبق تلقائيًا.",
    );
  };
  const execute = async (kind: "run" | "verify") => {
    if (parsedInput.error) {
      setEditorTab("input");
      setMessage(parsedInput.error);
      return;
    }
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const capturedSnapshot = snapshot;
    setBusy(kind);
    try {
      if (kind === "run") {
        const result = await api<RunResult>(
          "run",
          { source, input: parsedInput.value },
          controller.signal,
        );
        setRunResult(result);
        setRunSnapshot(capturedSnapshot);
        setResultTab(result.status === "passed" ? "output" : "diagnostics");
        setVerification({ roles: result.roles, snapshot: capturedSnapshot });
        setMessage(
          result.status === "passed"
            ? "اكتمل التشغيل الفعلي وفحص عقود كل خطوة."
            : (result.error ?? "فشل التشغيل. راجع التفاصيل."),
        );
      } else {
        const result = await api<{ analysis: Analysis; roles: RoleReport[] }>(
          "analyze",
          { source, input: parsedInput.value },
          controller.signal,
        );
        setVerification({ roles: result.roles, snapshot: capturedSnapshot });
        setResultTab("diagnostics");
        setMessage(
          result.analysis.valid
            ? "اجتاز المصدر والمدخل فحص العقود. لم يُشغّل أي مكوّن."
            : "وجد الفحص تعارضات. راجع التشخيصات.",
        );
      }
    } catch (error) {
      if ((error as Error).name !== "AbortError")
        setMessage((error as Error).message);
      else setMessage("أُلغي التشغيل؛ لم تُعتمد نتيجة جديدة.");
    } finally {
      setBusy(null);
    }
  };
  const plan = async () => {
    setProposal(null);
    setBusy("plan");
    try {
      setProposal(await api("plan", { intent }));
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const download = (report = false) => {
    const text =
      report && runResult ? JSON.stringify(runResult, null, 2) : source;
    const url = URL.createObjectURL(
      new Blob([text], {
        type: report ? "application/json" : "text/plain;charset=utf-8",
      }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = report
      ? "nasaq-evidence.json"
      : `${analysis.program?.flow ?? "flow"}.nasq`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage(
      report
        ? "صُدّر تقرير التشغيل مع المدخلات والمخرجات. تعامل معه وفق خصوصية بياناتك."
        : "صُدّر ملف نسق. بيانات الإدخال تبقى في المسودة المحلية.",
    );
  };

  const navigation: Array<{
    id: View;
    icon: typeof Workflow;
    label: string;
    count?: string;
  }> = [
    { id: "workspace", icon: Code2, label: "مساحة الربط" },
    { id: "agents", icon: Users, label: "فريق العمل", count: "8" },
    { id: "components", icon: Boxes, label: "المكونات والعقود", count: "8" },
    { id: "security", icon: ShieldCheck, label: "الأمن والصلاحيات" },
  ];

  return (
    <div className="app-shell">
      <header
        className="global-header"
        inert={isMobile && mobileNav}
        aria-label="شريط نسق الرئيسي"
      >
        <Logo />
        <span className="global-project" dir="ltr">
          nasaq <span>/</span> <strong>studio</strong>
        </span>
        <div className="project-search" role="search">
          <Search size={16} />
          <input
            ref={searchRef}
            type="search"
            aria-label="البحث في أمثلة المشروع"
            placeholder="ابحث في أمثلة المشروع…"
            value={fileSearch}
            onChange={(event) => setFileSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") setFileSearch("");
            }}
          />
          <kbd>Ctrl K</kbd>
          {fileSearch.trim() && (
            <div className="search-results">
              <strong>أمثلة المشروع</strong>
              {matchingExamples.length ? (
                matchingExamples.map((example) => (
                  <button
                    key={example.id}
                    disabled={!!busy}
                    aria-label={`افتح نتيجة ${example.name}`}
                    onClick={() => {
                      applyExample(example);
                      setView("workspace");
                      setFileSearch("");
                      searchRef.current?.focus();
                    }}
                  >
                    <FileCode2 size={16} />
                    <span>
                      {example.name}
                      <small dir="ltr">examples/{example.id}.nasq</small>
                    </span>
                    <ArrowLeft size={14} />
                  </button>
                ))
              ) : (
                <p>لا يوجد مثال مطابق. جرّب اسم اللغة أو المسار.</p>
              )}
            </div>
          )}
        </div>
        <div className="global-status">
          <Status state={connected ? "ok" : "warning"}>
            {connected
              ? "محلي متصل"
              : connectionError
                ? "غير متصل"
                : "جارٍ الاتصال"}
          </Status>
          <span className="global-avatar" aria-hidden="true">
            ن
          </span>
        </div>
      </header>
      <section
        className="repository-header"
        inert={isMobile && mobileNav}
        aria-label="مشروع نسق"
      >
        <div className="repository-identity">
          <div className="repository-name">
            <FolderOpen size={21} />
            <span dir="ltr">
              nasaq <span>/</span> <strong>studio</strong>
            </span>
            <span className="repository-visibility">محلي</span>
          </div>
          <span className="repository-description">
            افهم الأنظمة، وافحص الربط، وسلّم معرفة قابلة للصيانة.
          </span>
        </div>
        <nav className="repository-nav" aria-label="أقسام المشروع">
          <button
            className={`nav-item ${view === "builder" ? "active" : ""}`}
            aria-current={view === "builder" ? "page" : undefined}
            onClick={() => setView("builder")}
          >
            <Boxes size={17} />
            <span>مصنع التطبيقات</span>
          </button>
          {navigation.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${view === item.id ? "active" : ""}`}
              aria-current={view === item.id ? "page" : undefined}
              onClick={() => {
                setView(item.id);
                setMobileNav(false);
              }}
            >
              <item.icon size={17} />
              <span>{item.label}</span>
              {item.count && <span className="nav-count">{item.count}</span>}
            </button>
          ))}
          <button
            className={`nav-item ${view === "guide" ? "active" : ""}`}
            aria-current={view === "guide" ? "page" : undefined}
            onClick={() => setView("guide")}
          >
            <BookOpen size={17} />
            <span>التوثيق</span>
          </button>
        </nav>
      </section>
      <aside
        id="main-navigation"
        ref={sidebarRef}
        inert={isMobile && !mobileNav}
        aria-hidden={isMobile && !mobileNav ? true : undefined}
        className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}
        aria-label="التنقل الرئيسي"
        onKeyDown={(event) => {
          if (!isMobile || !mobileNav) return;
          if (event.key === "Escape") {
            event.preventDefault();
            setMobileNav(false);
          }
          if (event.key === "Tab") {
            const controls = Array.from(
              event.currentTarget.querySelectorAll<HTMLButtonElement>(
                "button:not(:disabled)",
              ),
            ).filter((element) => element.getClientRects().length > 0);
            const first = controls[0],
              last = controls.at(-1);
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault();
              last?.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              first?.focus();
            }
          }
        }}
      >
        <div className="sidebar-brand">
          <strong>ملفات المشروع</strong>
          <button
            className="icon-button mobile-close"
            aria-label="إغلاق القائمة"
            onClick={() => setMobileNav(false)}
          >
            <X size={19} />
          </button>
        </div>
        <div className="workspace-switch">
          <span className="workspace-icon">
            <GitBranch size={17} />
          </span>
          <span>
            المسودة الحالية<small dir="ltr">local / draft</small>
          </span>
          <span className="local-indicator" title="بيئة محلية" />
        </div>
        <div className="sidebar-projects">
          <div className="section-label">
            <span>المستكشف</span>
            <span>{defaults.length} أمثلة</span>
          </div>
          <details className="file-tree" open>
            <summary>
              <ChevronDown size={14} />
              <FolderOpen size={16} />
              <span dir="ltr">examples</span>
            </summary>
            {defaults.map((example) => (
              <button
                aria-label={example.name}
                className={`example-link ${exampleId === example.id ? "selected" : ""}`}
                key={example.id}
                disabled={!!busy}
                onClick={() => {
                  applyExample(example);
                  setView("workspace");
                  setMobileNav(false);
                }}
              >
                <FileCode2 size={16} />
                <span>
                  {example.name}
                  <small dir="ltr">{example.id}.nasq</small>
                </span>
                {exampleId === example.id && <i />}
              </button>
            ))}
          </details>
          <button
            className="explorer-file"
            onClick={() => {
              setView("workspace");
              setEditorTab("input");
              setMobileNav(false);
            }}
          >
            <Braces size={16} />
            <span dir="ltr">input.json</span>
          </button>
          <button
            className="explorer-file"
            onClick={() => {
              setFilter("all");
              setView("components");
              setMobileNav(false);
            }}
          >
            <Boxes size={16} />
            <span dir="ltr">components / registry</span>
          </button>
        </div>
        <div className="sidebar-bottom">
          <div className="build-note">
            <span className="build-symbol">
              <GitBranch size={18} />
            </span>
            <strong>عن هذا المشروع</strong>
            <p>
              بيئة محلية لربط المكونات وفحص عقودها، ومساعدة الفريق على
              نقل معرفة التشغيل. النتائج مرتبطة بفحوص فعلية.
            </p>
          </div>
          <button
            className={`nav-item ${view === "guide" ? "active" : ""}`}
            onClick={() => {
              setView("guide");
              setMobileNav(false);
            }}
          >
            <BookOpen size={18} />
            <span>دليل البداية</span>
            <ArrowUpLeft size={15} />
          </button>
          <div className="local-footer">
            <span className="avatar">ن</span>
            <span>
              بيئة محلية<small>نسق · الإصدار 0.1</small>
            </span>
            <Status state={connected ? "ok" : "warning"}>
              {connectionError
                ? "غير متصل"
                : connected
                  ? "متصل"
                  : "جارٍ الاتصال"}
            </Status>
          </div>
        </div>
      </aside>
      {mobileNav && (
        <button
          className="nav-overlay"
          aria-label="إغلاق القائمة الجانبية"
          onClick={() => setMobileNav(false)}
        />
      )}

      <div className="main-shell" inert={isMobile && mobileNav}>
        <div className="topbar">
          <div className="breadcrumb">
            <button
              ref={menuRef}
              className="icon-button mobile-menu"
              aria-label="فتح القائمة"
              aria-controls="main-navigation"
              aria-expanded={mobileNav}
              onClick={() => setMobileNav(true)}
            >
              <Menu size={21} />
            </button>
            <span className="breadcrumb-home" dir="ltr">
              studio
            </span>
            <span className="slash">/</span>
            <strong>{viewTitles[view]}</strong>
          </div>
          <div className="topbar-status">
            <span className="version">مسودة محلية</span>
            <span className="divider" />
            <Globe2 size={14} />
            <span>محلي على جهازك</span>
          </div>
        </div>
        <main id="main-content">
          <div className="page-heading">
            <div>
              <h1>
                {view === "workspace" ? (
                  <>
                    <FileCode2 size={22} /> محرّر المسار
                  </>
                ) : (
                  viewTitles[view]
                )}
              </h1>
              <p>
                {view === "workspace"
                  ? "حرّر المصدر والمدخلات، ثم راجع العقود ونتائج التشغيل."
                  : view === "agents"
                    ? "ثمانية أدوار واضحة. كل نتيجة مرتبطة بفحص وحدود معلنة."
                    : view === "components"
                      ? "سجل مكونات موثوق، وواجهات محددة عند كل نقطة اتصال."
                      : view === "security"
                        ? "صلاحيات محدودة وحدود تنفيذ صريحة للإصدار المحلي."
                        : view === "builder"
                          ? "راجع مواصفة التطبيق وخطة الملفات قبل التوليد."
                          : "من أول سطر إلى تشغيل فعلي بين لغات مختلفة."}
              </p>
            </div>
            <div className="heading-actions">
              {view === "workspace" ? (
                <>
                  <button
                    className="button secondary"
                    onClick={() => download()}
                  >
                    <Download size={16} />
                    تصدير
                  </button>
                  <button
                    className="button primary"
                    disabled={!canRun || !!busy}
                    onClick={() => void execute("run")}
                  >
                    {busy === "run" ? (
                      <LoaderCircle className="spin" size={16} />
                    ) : (
                      <Play size={15} fill="currentColor" />
                    )}
                    <span>تشغيل المسار</span>
                  </button>
                </>
              ) : (
                <button
                  className="button secondary"
                  onClick={() => setView("workspace")}
                >
                  <Workflow size={16} />
                  افتح مساحة الربط
                </button>
              )}
            </div>
          </div>

          {connectionError && (
            <div className="banner error-banner" role="alert">
              <XCircle size={18} />
              <span>{connectionError}</span>
              <button className="text-button" onClick={() => void load()}>
                إعادة الاتصال
              </button>
            </div>
          )}

          {view === "workspace" && (
            <>
              <div className="language-bar">
                <div className="language-bar-label">
                  <Layers3 size={16} />
                  <span>بيئات الربط</span>
                </div>
                <div className="language-pills">
                  {languages.map((language) => {
                    const runtime = meta?.runtimes.find(
                      (item) => item.language === language,
                    );
                    return (
                      <button
                        key={language}
                        className={`language-pill ${runtime?.available ? "" : "unavailable"}`}
                        title={runtime?.detail ?? "جارٍ التحقق من البيئة"}
                        onClick={() => {
                          setFilter(language);
                          setView("components");
                        }}
                      >
                        <LanguageMark language={language} />
                        <span dir="ltr">{languageNames[language]}</span>
                        <i
                          className={
                            runtime?.available ? "ready-dot" : "pending-dot"
                          }
                        />
                      </button>
                    );
                  })}
                </div>
                <span className="language-bar-note">
                  {meta
                    ? `${meta.runtimes.filter((item) => item.available).length} من ${languages.length} جاهزة`
                    : "نفحص البيئات…"}
                </span>
              </div>

              <section className="intent-panel" aria-label="اقتراح مسار">
                <div className="intent-label">
                  <span className="intent-symbol">
                    <Workflow size={19} />
                  </span>
                  <strong>ابدأ بفكرتك</strong>
                  <span>أو عدّل الكود مباشرة</span>
                  <span className="quiet-badge">قوالب محلية</span>
                </div>
                <div className="intent-composer">
                  <textarea
                    aria-label="وصف الربط المطلوب"
                    rows={1}
                    maxLength={2000}
                    value={intent}
                    onChange={(event) => setIntent(event.target.value)}
                    placeholder="مثال: اربط اللغات الخمس لتحويل قيمة وتحليلها…"
                    disabled={!!busy}
                  />
                  <div className="composer-actions">
                    <VoiceInput
                      onText={setIntent}
                      onMessage={setMessage}
                      disabled={!!busy}
                    />
                    <button
                      className="button composer-submit"
                      disabled={!intent.trim() || !!busy || !connected}
                      onClick={() => void plan()}
                    >
                      {busy === "plan" ? (
                        <LoaderCircle size={17} className="spin" />
                      ) : (
                        <ArrowLeft size={18} />
                      )}
                      <span>اقتراح المسار</span>
                    </button>
                  </div>
                </div>
                {proposal && (
                  <div className="proposal">
                    <div>
                      <strong>{proposal.example.name}</strong>
                      <p>{proposal.message}</p>
                      <code dir="ltr">{proposal.example.description}</code>
                    </div>
                    <div className="proposal-actions">
                      <button
                        className="button primary"
                        onClick={() => applyExample(proposal.example)}
                      >
                        تحميل للمراجعة
                      </button>
                      <button
                        className="icon-button"
                        aria-label="إغلاق الاقتراح"
                        onClick={() => setProposal(null)}
                      >
                        <X size={17} />
                      </button>
                    </div>
                  </div>
                )}
              </section>

              <div className="workbench-grid">
                <EditorPanel
                  sourceSnapshot={sourceAnalysis.snapshot} analyzing={analyzing}
                  analysisFailed={sourceAnalysis.failed} retryAnalysis={sourceAnalysis.retry}
                  source={source} setSource={setSource}
                  inputText={inputText} setInputText={setInputText}
                  editorTab={editorTab} setEditorTab={setEditorTab}
                  busy={busy} canUndo={!!history.length} undo={undo}
                  setMessage={setMessage} inputError={parsedInput.error || analysis.diagnostics.filter(issue => issue.code === "INPUT_CONTRACT").map(issue => issue.message).join("؛ ")}
                  errors={errors} flowName={analysis.program?.flow ?? "flow"}
                  inputType={analysis.program?.inputType ?? "JSON"}
                />

                <FlowPanel analysis={analysis} analyzing={analyzing} stale={stale} runResult={runResult} />
              </div>

              <ResultsPanel
                analyzing={analyzing}
                analysis={analysis} resultTab={resultTab} setResultTab={setResultTab}
                runResult={runResult} busy={busy} connected={connected} stale={stale}
                inputError={parsedInput.error} errors={errors}
                unavailableCount={unavailable.length} hasMeta={!!meta}
                onVerify={() => void execute("verify")}
                onCancel={() => request.current?.abort()}
                onExport={() => download(true)}
              />
              <div className="workspace-bottom">
                <span>
                  <ShieldCheck size={14} />
                  المكوّنات المرفقة فقط · دون إرسال الكود إلى نموذج
                </span>
                <button
                  className="text-button"
                  onClick={() => setResetConfirm(true)}
                >
                  <RefreshCw size={13} />
                  استعادة المثال
                </button>
              </div>
              {resetConfirm && (
                <div className="banner">
                  <span>
                    استعادة المثال تستبدل المصدر والمدخل الحاليين. يمكنك التراجع
                    بعدها.
                  </span>
                  <button
                    className="button secondary"
                    onClick={() =>
                      applyExample(
                        defaults.find((item) => item.id === exampleId) ??
                          defaults[1],
                      )
                    }
                  >
                    استعادة
                  </button>
                  <button
                    className="text-button"
                    onClick={() => setResetConfirm(false)}
                  >
                    إلغاء
                  </button>
                </div>
              )}
            </>
          )}

          {view === "agents" && <RolesView meta={meta} roles={roles} />}

          {view === "components" && (
            <ComponentsView meta={meta} filter={filter} setFilter={setFilter} load={load} />
          )}

          {view === "builder" && <AppBuilder />}
          {view === "security" && <SecurityView />}

          {view === "guide" && (
            <GuideView onTryExample={() => {
              applyExample(defaults[1]);
              setView("workspace");
            }} />
          )}
        </main>
        <footer className="app-footer">
          <span>
            <i className={connected ? "ready-dot" : "pending-dot"} />
            {connectionError
              ? "الخادم المحلي غير متصل"
              : connected
                ? "الخادم المحلي متصل"
                : "بانتظار الخادم"}
          </span>
          <span>
            فحوص محلية · فهم AI محلي اختياري
            <ShieldCheck size={13} />
          </span>
          <span className="mono">
            NASA<span className="mint">Q</span> / LOCAL FIRST
          </span>
        </footer>
      </div>
      {message && (
        <div className="toast" role="status">
          <span>{message}</span>
          <button
            className="icon-button"
            aria-label="إغلاق التنبيه"
            onClick={() => setMessage("")}
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
