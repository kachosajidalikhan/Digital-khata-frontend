import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { useI18n } from "../../i18n";
import { cx } from "../../utils/formatting";

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

export function Modal({ onClose, children, wide }) {
  const { t } = useI18n();
  const box = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  // Esc closes, Tab stays inside the dialog, focus returns to the previous element on close
  useEffect(() => {
    const prev = document.activeElement;
    box.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") return closeRef.current();
      if (e.key !== "Tab" || !box.current) return;
      const els = [...box.current.querySelectorAll(FOCUSABLE)];
      if (!els.length) return e.preventDefault();
      const first = els[0],
        last = els[els.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className={cx(
          "relative mt-8 w-full rounded-2xl bg-white p-6 shadow-2xl outline-none",
          wide ? "max-w-3xl" : "max-w-xl",
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label={t("common.close")}
          className="absolute end-3 top-3 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
        >
          <X size={18} />
        </button>
        {children}
      </div>
    </div>
  );
}
