"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Icon } from "./Icons";

type Fields = Record<string, string | number | null | undefined>;

/**
 * Two-step delete against a plain HTML form endpoint (/api/m/…):
 * first click arms it ("¿Seguro?"), second click submits. No Server Actions,
 * so it works inside any proxy or iframe. Disarms after a few seconds.
 */
export function DeleteButton({
  actionUrl,
  fields,
  label = "Eliminar",
  confirmLabel = "¿Seguro? Eliminar",
  variant = "button",
  title,
  className = "",
}: {
  actionUrl: string;
  fields: Fields;
  label?: string;
  confirmLabel?: string;
  variant?: "button" | "icon";
  title?: string;
  className?: string;
}) {
  const [armed, setArmed] = useState(false);
  const armedRef = useRef(false);

  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => {
      armedRef.current = false;
      setArmed(false);
    }, 4500);
    return () => clearTimeout(timer);
  }, [armed]);

  return (
    <form
      action={actionUrl}
      method="post"
      className={`inline-flex ${className}`}
      onSubmit={(event) => {
        if (!armedRef.current) {
          event.preventDefault();
          armedRef.current = true;
          setArmed(true);
        }
      }}
    >
      {Object.entries(fields).map(([name, value]) =>
        value === null || value === undefined ? null : (
          <input key={name} type="hidden" name={name} value={String(value)} />
        ),
      )}
      <DeleteInner
        armed={armed}
        onArm={() => {
          armedRef.current = true;
          setArmed(true);
        }}
        label={label}
        confirmLabel={confirmLabel}
        variant={variant}
        title={title ?? label}
      />
    </form>
  );
}

function DeleteInner({
  armed,
  onArm,
  label,
  confirmLabel,
  variant,
  title,
}: {
  armed: boolean;
  onArm: () => void;
  label: string;
  confirmLabel: string;
  variant: "button" | "icon";
  title: string;
}) {
  const { pending } = useFormStatus();

  if (pending) {
    return (
      <button key="pending" type="button" disabled className="btn btn-danger !px-2.5 !py-1.5 !text-[11px]">
        <span className="h-3 w-3 animate-spin rounded-full border-2 border-rose-300/30 border-t-rose-200" />
        Eliminando…
      </button>
    );
  }

  if (armed) {
    return (
      <button
        key="confirm"
        type="submit"
        autoFocus
        className={`btn btn-danger-solid wiggle ${variant === "icon" ? "!px-2.5 !py-1.5 !text-[11px]" : ""}`}
      >
        <Icon name="trash" className="h-3.5 w-3.5" />
        {confirmLabel}
      </button>
    );
  }

  if (variant === "icon") {
    return (
      <button
        key="arm"
        type="button"
        onClick={onArm}
        title={title}
        aria-label={title}
        className="grid h-7 w-7 place-items-center rounded-lg text-white/45 transition hover:bg-rose-500/15 hover:text-rose-300"
      >
        <Icon name="trash" className="h-3.5 w-3.5" />
      </button>
    );
  }

  return (
    <button key="arm" type="button" onClick={onArm} title={title} className="btn btn-danger">
      <Icon name="trash" className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}
