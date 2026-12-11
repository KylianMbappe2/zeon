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
    <section className="rounded-md border-2 border-navy bg-sheet p-4" aria-labelledby="approval-title">
      <h3 id="approval-title" ref={heading} tabIndex={-1} className="font-serif text-xl outline-none">
        Tu embajada te pregunta
      </h3>
      <p className="mt-2 text-base">{approval.question}</p>
      <div className="mt-4 flex gap-3">
        <button
          type="button"
          disabled={replay}
          onClick={() => onAnswer(true)}
          className="rounded-md border border-seal px-4 py-2 font-medium text-seal hover:bg-seal hover:text-sheet focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:opacity-50"
        >
          Sí{approval.amountPerPerson !== undefined && `, acepto $${approval.amountPerPerson}`}
        </button>
        <button
          type="button"
          disabled={replay}
          onClick={() => onAnswer(false)}
          className="rounded-md bg-navy px-4 py-2 font-medium text-sheet hover:bg-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:opacity-50"
        >
          No
        </button>
      </div>
      {replay && <p className="mt-2 text-sm text-ink-3">Repetición: la respuesta viene de la grabación.</p>}
    </section>
  );
}
