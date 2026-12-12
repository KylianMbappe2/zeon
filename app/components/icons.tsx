import {
  BadgeCheck,
  Bot,
  Brain,
  CalendarDays,
  CircleX,
  CreditCard,
  Feather,
  FileCode2,
  Gauge,
  Hand,
  Handshake,
  MessageCircle,
  MessageSquareText,
  ShieldCheck,
  ShieldX,
  TriangleAlert,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { siClaude, siLanggraph, siMeta, type SimpleIcon } from "simple-icons";
import type { Vendor } from "@/src/core/protocol";
import type { IconName } from "@/src/view/view-state";

export const ICON: Record<IconName, LucideIcon> = {
  request: MessageSquareText,
  schedule: CalendarDays,
  reservation: Utensils,
  payment: CreditCard,
  message: MessageCircle,
  thought: Brain,
  decision: Gauge,
  blocked: ShieldX,
  ask: Hand,
  verified: BadgeCheck,
  failed: CircleX,
  error: TriangleAlert,
  portero: ShieldCheck,
  negotiate: Handshake,
};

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
