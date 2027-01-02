"use client";

import { type FormEvent, useId, useState } from "react";
import { submitVoluntaryReferralAction } from "@/app/(legacy)/panel/referralPromptActions";
import type { Dictionary } from "@/lib/i18n/types";

type VoluntaryReferralPromptProps = {
  labels: Dictionary["panel"]["referralPrompt"];
  options: Dictionary["auth"]["register"]["referralOptions"];
};

export default function VoluntaryReferralPrompt({
  labels,
  options,
}: VoluntaryReferralPromptProps) {
  const titleId = useId();
  const descId = useId();
  const selectId = useId();

  const [hidden, setHidden] = useState(false);
  const [selected, setSelected] = useState("");
  const [pendingAction, setPendingAction] = useState<"save" | "dismiss" | null>(
    null
  );
  const [error, setError] = useState("");

  if (hidden) {
    return null;
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingAction) return;

    if (!selected) {
      setError(labels.errorSelect);
      return;
    }

    setError("");
    setPendingAction("save");
    try {
      const result = await submitVoluntaryReferralAction("save", selected);
      if (result.ok) {
        setHidden(true);
        return;
      }
      setError(
        result.code === "invalid_input"
          ? labels.errorSelect
          : labels.errorGeneric
      );
    } catch {
      setError(labels.errorGeneric);
    } finally {
      setPendingAction(null);
    }
  }

  async function handleDismiss() {
    if (pendingAction) return;

    setError("");
    setPendingAction("dismiss");
    try {
      const result = await submitVoluntaryReferralAction("dismiss", null);
      if (result.ok) {
        setHidden(true);
        return;
      }
      setError(labels.errorGeneric);
    } catch {
      setError(labels.errorGeneric);
    } finally {
      setPendingAction(null);
    }
  }

  const isBusy = pendingAction !== null;

  return (
    <aside
      role="region"
      aria-labelledby={titleId}
      aria-describedby={descId}
      className="fixed bottom-4 right-4 z-[85] w-[calc(100%-2rem)] max-w-md rounded-2xl border border-emerald-200 bg-white p-5 shadow-2xl"
    >
      <form onSubmit={handleSave} className="space-y-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-[#1a5f3c]">
            {labels.badge}
          </p>
          <h2 id={titleId} className="mt-1 text-base font-extrabold text-slate-900">
            {labels.title}
          </h2>
          <p id={descId} className="mt-1 text-xs leading-5 text-slate-500">
            {labels.description}
          </p>
        </div>

        <div>
          <label htmlFor={selectId} className="sr-only">
            {labels.title}
          </label>
          <select
            id={selectId}
            name="referralSource"
            value={selected}
            onChange={(e) => {
              setSelected(e.target.value);
              if (error) setError("");
            }}
            disabled={isBusy}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#1a5f3c] focus:ring-2 focus:ring-[#1a5f3c]/20 disabled:opacity-60"
          >
            <option value="">{labels.placeholder}</option>
            {options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {error ? (
          <p role="alert" className="text-xs font-medium text-red-700">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={handleDismiss}
            disabled={isBusy}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a5f3c]/40 disabled:opacity-60"
          >
            {pendingAction === "dismiss" ? labels.skipping : labels.skip}
          </button>
          <button
            type="submit"
            disabled={isBusy}
            className="rounded-xl bg-[#1a5f3c] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#154d31] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a5f3c]/50 disabled:opacity-60"
          >
            {pendingAction === "save" ? labels.saving : labels.save}
          </button>
        </div>
      </form>
    </aside>
  );
}
