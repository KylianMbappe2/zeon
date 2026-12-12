"use client";

import { useEffect, useRef } from "react";
import { money } from "@/src/core/money";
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
  const button = "rounded-full px-5 py-2.5 text-[15px] font-medium transition-transform enabled:active:scale-95 disabled:opacity-60";
  return (
    <section className="enter rounded-[26px] bg-card p-5 text-center shadow-[0_0_0_1px_rgb(0_0_0/0.05),0_12px_40px_rgb(0_0_0/0.16)]" aria-labelledby="approval-title">
      <h3 id="approval-title" ref={heading} tabIndex={-1} className="text-[13px] font-semibold text-blue outline-none">
        Neo te pregunta
      </h3>
      <p className="mx-auto mt-2 max-w-md text-[17px] leading-snug font-semibold tracking-tight">{approval.question}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2.5">
        <button type="button" disabled={replay} onClick={() => onAnswer(true)} className={`${button} bg-fill text-ink enabled:hover:bg-line-strong`}>
          Sí{approval.amount !== undefined && `, a ${money(approval.amount)}`}
        </button>
        <button type="button" disabled={replay} onClick={() => onAnswer(false)} className={`${button} bg-blue text-white enabled:hover:brightness-110`}>
          No, negocia
        </button>
      </div>
      {replay && <p className="mt-3 text-[13px] text-ink-3">Repetición: la respuesta viene de la grabación.</p>}
    </section>
  );
}
