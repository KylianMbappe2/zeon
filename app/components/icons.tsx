import { Bot, Feather, FileCode2, type LucideIcon } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import { siClaude, siLanggraph, siMeta, type SimpleIcon } from "simple-icons";
import claudeApp from "@/public/agents/claude.png";
import hermesApp from "@/public/agents/hermes.png";
import museApp from "@/public/agents/muse.png";
import type { Vendor } from "@/src/core/protocol";

export const VENDOR_NAME: Record<Vendor, string> = { muse: "Muse", claude: "Claude", hermes: "Hermes", langgraph: "LangGraph · Py", script: "Guion" };

// Muse is Meta's agent; Hermes (Nous Research) has no logo in simple-icons, so it gets the messenger's feather.
const BRAND: Partial<Record<Vendor, SimpleIcon>> = { claude: siClaude, muse: siMeta, langgraph: siLanggraph };
const FALLBACK: Partial<Record<Vendor, LucideIcon>> = { hermes: Feather, script: FileCode2 };

/** The logo of the agent behind a person or business, in the current text colour. */
export function VendorIcon({ vendor, className = "size-3.5" }: { vendor?: Vendor; className?: string }) {
  const brand = vendor && BRAND[vendor];
  if (brand) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
        <path d={brand.path} />
      </svg>
    );
  }
  const Icon = (vendor && FALLBACK[vendor]) || Bot;
  return <Icon aria-hidden className={className} />;
}

/** What each agent is in the story, shown instead of people's names. */
export const ROLE: Record<string, string> = {
  tu: "Tú",
  ana: "Tu agente",
  luis: "Amigo",
  sofi: "Amiga",
  taqueria: "Restaurante",
  promo: "Spam",
  impostor: "Impostor",
};

// The apps' own icons, taken from the installed Claude, Hermes Agent and Muse apps.
const APP: Partial<Record<Vendor, StaticImageData>> = { claude: claudeApp, hermes: hermesApp, muse: museApp };

/** An agent's app icon as a rounded tile; a vendor without an app gets its logo on a dark tile. */
export function AppIcon({ vendor, size }: { vendor?: Vendor; size: number }) {
  const app = vendor && APP[vendor];
  const tile = vendor === "hermes" ? "bg-white" : app ? "" : "border border-line-strong bg-surface text-ink-2";
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden rounded-[22%] ${tile}`} style={{ width: size, height: size }}>
      {app ? <Image src={app} alt="" width={size} height={size} /> : <VendorIcon vendor={vendor} className="size-1/2" />}
    </span>
  );
}
