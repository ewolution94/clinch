import { useState } from "react";
import { useStrings } from "../lib/useSettings";

export function Legend() {
  const t = useStrings();
  const [open, setOpen] = useState(false);

  return (
    <section className="rounded-2xl border border-line bg-ink/40">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <span className="font-mono text-[13px] tracking-[0.18em] text-mist">
          {t.legendTitle}
        </span>
        <span
          className="font-mono text-[15.5px] text-mist transition-transform"
          style={{ transform: open ? "rotate(45deg)" : "none" }}
        >
          +
        </span>
      </button>
      <div className="drawer" data-open={open}>
        <div>
          <div className="grid gap-4 px-4 pb-4 sm:grid-cols-2 lg:grid-cols-4">
            {t.legendRules.map((rule) => (
              <div key={rule.title} className="flex flex-col gap-1.5">
                <h4 className="font-display text-[15.5px] font-semibold text-paper">
                  {rule.title}
                </h4>
                <p className="font-display text-[14.5px] leading-relaxed text-mist">
                  {rule.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
