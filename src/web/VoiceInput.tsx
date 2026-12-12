import { useEffect, useRef, useState } from "react";
import { Mic, Square, X } from "lucide-react";

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult:
    | ((event: {
        results: ArrayLike<ArrayLike<{ transcript: string }>>;
      }) => void)
    | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
declare global {
  interface Window {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  }
}

export function VoiceInput({
  onText,
  onMessage,
  disabled,
}: {
  onText: (text: string) => void;
  onMessage: (text: string) => void;
  disabled?: boolean;
}) {
  const [listening, setListening] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const recognition = useRef<Recognition | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      recognition.current?.abort();
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const stop = () => recognition.current?.stop();
  const begin = () => {
    setConsentOpen(false);
    const Constructor =
      window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Constructor) {
      onMessage(
        "المتصفح لا يدعم التعرف الصوتي هنا. يمكنك كتابة الطلب في الحقل نفسه.",
      );
      return;
    }
    const instance = new Constructor();
    recognition.current = instance;
    instance.lang = "ar-SA";
    instance.continuous = false;
    instance.interimResults = false;
    instance.onresult = (event) => {
      const text = Array.from(event.results)
        .map((result) => result[0].transcript)
        .join(" ");
      onText(text);
      onMessage("أُدرج النص المسموع. راجعه قبل اقتراح المسار؛ لم يُنفذ شيء.");
    };
    instance.onerror = (event) =>
      onMessage(
        event.error === "not-allowed"
          ? "لم يُسمح بالميكروفون. يمكنك متابعة الكتابة."
          : "تعذّر التعرف على الصوت. جرّب مرة أخرى أو اكتب الطلب.",
      );
    instance.onend = () => {
      setListening(false);
      if (timer.current) clearTimeout(timer.current);
    };
    try {
      instance.start();
      setListening(true);
      timer.current = setTimeout(() => instance.stop(), 30_000);
    } catch {
      setListening(false);
      onMessage("تعذّر بدء الميكروفون. أعد المحاولة أو اكتب الطلب.");
    }
  };
  return (
    <>
      <button
        type="button"
        className={`icon-button voice-button ${listening ? "listening" : ""}`}
        aria-label={listening ? "إيقاف الاستماع" : "إدخال بالصوت"}
        title={listening ? "إيقاف الاستماع" : "إدخال بالصوت"}
        disabled={disabled}
        onClick={listening ? stop : () => setConsentOpen(true)}
      >
        {listening ? <Square size={17} /> : <Mic size={19} />}
      </button>
      {consentOpen && (
        <div
          className="voice-notice"
          role="group"
          aria-label="خصوصية الإدخال الصوتي"
        >
          <button
            className="icon-button close-notice"
            aria-label="إغلاق تنبيه الصوت"
            onClick={() => setConsentOpen(false)}
          >
            <X size={16} />
          </button>
          <strong>قبل تشغيل الميكروفون</strong>
          <p>
            قد يرسل المتصفح الصوت إلى مزوّد التعرف الخاص به. نسق لا يحفظ
            التسجيل، ولن يطبّق النص أو يشغّله تلقائيًا.
          </p>
          <button className="button secondary" onClick={begin}>
            أوافق، ابدأ الاستماع
          </button>
        </div>
      )}
    </>
  );
}
