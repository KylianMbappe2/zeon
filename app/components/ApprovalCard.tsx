"use client";

import { useEffect, useRef } from "react";
import type { ViewState } from "@/src/view/view-state";

export function ApprovalCard({
  approval,
  replay,
  onAnswer,
}: {
  approval: NonNullable<ViewState["pendingApproval"]>;
  replay: boolean;
  onAnswer: (approved: boolean) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, [approval.id]);
  return (
    <section className="shrink-0 rounded-xl border border-signal bg-surface p-5" aria-labelledby="approval-title">
      <h3 id="approval-title" ref={heading} tabIndex={-1} className="label-caps text-signal outline-none">
        Tu embajada te pregunta
      </h3>
      <p className="mt-4 text-lg leading-snug">{approval.question}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={replay}
          onClick={() => onAnswer(true)}
          className="label-caps rounded-lg border border-line-strong px-4 py-3 text-ink enabled:hover:border-ink disabled:opacity-50"
        >
          Sí{approval.amountPerPerson !== undefined && `, acepto $${approval.amountPerPerson}`}
        </button>
        <button
          type="button"
          disabled={replay}
          onClick={() => onAnswer(false)}
          className="label-caps rounded-lg border border-ink bg-ink px-6 py-3 text-bg enabled:hover:bg-ink-2 disabled:opacity-50"
        >
          No
        </button>
      </div>
      {replay && <p className="mt-3 text-sm text-ink-3">Repetición: la respuesta viene de la grabación.</p>}
    </section>
  );
}
