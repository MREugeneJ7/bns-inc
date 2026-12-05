"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Icon } from "./Icons";

const CONFIRM_WORD = "BORRAR";

/**
 * Destructive, irreversible action: you must type the word. Used for "wipe my
 * data" and "replace my data with the demo", where a stray click would be
 * unrecoverable.
 */
export function ConfirmWordButton({
  actionUrl,
  fields,
  label,
  warning,
  confirmLabel = `Escribe ${CONFIRM_WORD} y pulsa`,
}: {
  actionUrl: string;
  fields: Record<string, string | number | null | undefined>;
  label: string;
  warning: string;
  confirmLabel?: string;
}) {
  const [armed, setArmed] = useState(false);
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const ready = value.trim().toUpperCase() === CONFIRM_WORD;

  useEffect(() => {
    if (armed) inputRef.current?.focus();
    else setValue("");
  }, [armed]);

  return (
    <form action={actionUrl} method="post" className="w-full">
      {Object.entries(fields).map(([name, v]) =>
        v === null || v === undefined ? null : (
          <input key={name} type="hidden" name={name} value={String(v)} />
        ),
      )}
      {!armed ? (
        <button type="button" className="btn btn-danger w-full" onClick={() => setArmed(true)}>
          <Icon name="trash" className="h-4 w-4" />
          {label}
        </button>
      ) : (
        <div className="panel-tight w-full p-3">
          <p className="text-xs text-rose-200">{warning}</p>
          <label className="mt-2 block">
            <span className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-white/45">
              {confirmLabel}
            </span>
            <input
              ref={inputRef}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={CONFIRM_WORD}
              autoComplete="off"
              className="field uppercase"
            />
          </label>
          <div className="mt-2 flex gap-2">
            <DeleteSubmit ready={ready} label={label} />
            <button type="button" className="btn btn-ghost flex-1" onClick={() => setArmed(false)}>
              Mejor no
            </button>
          </div>
        </div>
      )}
    </form>
  );
}

function DeleteSubmit({ ready, label }: { ready: boolean; label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={!ready || pending} className="btn btn-danger-solid flex-1 disabled:opacity-40">
      {pending ? (
        <>
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          Borrando…
        </>
      ) : (
        label
      )}
    </button>
  );
}
