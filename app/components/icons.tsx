import { Bot, Store } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import claudeApp from "@/public/agents/claude.png";
import hermesApp from "@/public/agents/hermes.png";
import museApp from "@/public/agents/muse.png";
import neoRing from "@/public/agents/neo-ring.png";
import neoLogo from "@/public/agents/neo.png";
import type { Vendor } from "@/src/core/protocol";

// The apps' own icons, taken from the installed Claude, Hermes Agent and Muse apps.
const APP: Partial<Record<Vendor, StaticImageData>> = { claude: claudeApp, hermes: hermesApp, muse: museApp };

/** An agent's app icon as a rounded tile; a shop without an app gets a storefront. */
export function AppIcon({ vendor, size }: { vendor?: Vendor; size: number }) {
  const app = vendor && APP[vendor];
  const Icon = vendor === "script" ? Store : Bot;
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden rounded-[24%] shadow-[0_0_0_1px_rgb(0_0_0/0.06)] ${app ? "bg-white" : "bg-bubble text-ink-2"}`} style={{ width: size, height: size }}>
      {app ? (
        <Image src={app} alt="" width={size} height={size} />
      ) : (
        <Icon aria-hidden className="size-1/2" />
      )}
    </span>
  );
}

/** Neo's own tile: the whole logo, or just its ring at avatar size, where the word would not read. */
export function NeoIcon({ size }: { size: number }) {
  return (
    <span className="grid shrink-0 place-items-center overflow-hidden rounded-[24%] bg-black" style={{ width: size, height: size }}>
      <Image src={size < 48 ? neoRing : neoLogo} alt="" width={size * 0.9} loading="eager" />
    </span>
  );
}
