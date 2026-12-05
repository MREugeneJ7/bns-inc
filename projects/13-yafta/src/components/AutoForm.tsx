"use client";

import type { ReactNode } from "react";

/**
 * Wraps a GET form and submits it automatically whenever a select/input
 * inside changes, so filters feel instant without a page reload button.
 */
export function AutoForm({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <form
      method="get"
      className={className}
      onChange={(event) => {
        const target = event.target as HTMLElement;
        if (target instanceof HTMLInputElement && target.type === "text") return;
        event.currentTarget.requestSubmit();
      }}
    >
      {children}
    </form>
  );
}
