import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import { useI18n } from "../../i18n";
import { cx } from "../../utils/formatting";
import { field } from "./Field";

const MAX = 50; // list mein ek waqt mein itne dikhao, baaki search se
const digits = (s) => String(s || "").replace(/\D/g, "");
const customerLabel = (c) => c.name + (c.cnicNo ? ` (${c.cnicNo})` : c.phone ? ` (${c.phone})` : "");

export function CustomerPicker({ label, customers, value, onChange }) {
  const { t } = useI18n();
  const id = useId();
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hi, setHi] = useState(0);

  const selected = customers.find((c) => c.cid === value);

  const results = useMemo(() => {
    const text = q.trim().toLowerCase();
    if (!text) return customers;
    // sirf number likhe ho to CNIC/phone dashes ke baghair bhi match ho (3520212345671)
    const d = /^[\d\s\-+]+$/.test(text) ? digits(text) : "";
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(text) ||
        (c.cnicNo || "").toLowerCase().includes(text) ||
        (d && (digits(c.cnicNo).includes(d) || digits(c.phone).includes(d))),
    );
  }, [customers, q]);
  const shown = results.slice(0, MAX);

  useEffect(() => {
    if (open) listRef.current?.querySelector(`[data-i="${hi}"]`)?.scrollIntoView({ block: "nearest" });
  }, [hi, open]);

  const choose = (c) => {
    onChange(c.cid);
    setOpen(false);
    setQ("");
  };
  const openList = () => {
    setQ("");
    setHi(0);
    setOpen(true);
  };
  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) return openList();
      setHi((h) => Math.min(h + 1, shown.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHi((h) => Math.max(h - 1, 0));
    } else if (e.key === "Enter" && open) {
      e.preventDefault();
      if (shown[hi]) choose(shown[hi]);
    } else if (e.key === "Escape") {
      setOpen(false);
      setQ("");
    }
  };

  return (
    <div className="relative">
      <label htmlFor={id} className="block text-xs font-medium text-slate-500">
        {label}
      </label>
      <div className="relative">
        <Search size={15} className="pointer-events-none absolute start-3 top-1/2 mt-0.5 -translate-y-1/2 text-slate-400" />
        <input
          ref={inputRef}
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-activedescendant={open && shown[hi] ? `${id}-o${hi}` : undefined}
          autoComplete="off"
          dir="auto"
          className={cx(field, "ps-9 pe-9")}
          value={open ? q : selected ? customerLabel(selected) : ""}
          placeholder={open && selected ? customerLabel(selected) : t("picker.search")}
          onFocus={openList}
          onClick={() => !open && openList()}
          onBlur={() => {
            setOpen(false);
            setQ("");
          }}
          onChange={(e) => {
            setQ(e.target.value);
            setHi(0);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label={t("picker.search")}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => (open ? setOpen(false) : (openList(), inputRef.current?.focus()))}
          className="absolute end-1 top-1/2 mt-0.5 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:text-emerald-700"
        >
          <ChevronDown size={16} className={cx("transition", open && "rotate-180")} />
        </button>
      </div>

      {open && (
        <ul
          id={`${id}-list`}
          ref={listRef}
          role="listbox"
          onMouseDown={(e) => e.preventDefault()} // click se input ka blur na ho
          className="absolute z-30 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-slate-200 bg-surface py-1 shadow-lg"
        >
          {shown.length === 0 && <li className="px-3 py-2 text-sm text-slate-400">{t("picker.noMatch")}</li>}
          {shown.map((c, i) => (
            <li
              key={c.cid}
              id={`${id}-o${i}`}
              data-i={i}
              role="option"
              aria-selected={c.cid === value}
              onClick={() => choose(c)}
              onMouseEnter={() => setHi(i)}
              className={cx(
                "cursor-pointer px-3 py-2 text-sm",
                i === hi && "bg-emerald-50",
                c.cid === value ? "font-semibold text-emerald-800" : "text-slate-700",
              )}
            >
              <bdi className="block">{c.name}</bdi>
              {(c.cnicNo || c.phone) && (
                <span className="block text-xs font-normal text-slate-400">
                  <bdi dir="ltr">{[c.cnicNo, c.phone].filter(Boolean).join(" · ")}</bdi>
                </span>
              )}
            </li>
          ))}
          {results.length > MAX && (
            <li className="px-3 py-1.5 text-xs text-slate-400">{t("picker.more", { count: results.length - MAX })}</li>
          )}
        </ul>
      )}
    </div>
  );
}