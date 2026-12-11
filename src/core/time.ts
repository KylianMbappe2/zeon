const DAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

/** "2026-12-18T20:00" (local time) → "Viernes 8pm" */
export function dayTime(slot: string): string {
  const [y, mo, d, h, mi] = slot.split(/[-T:]/).map(Number);
  const day = DAYS[new Date(y, mo - 1, d).getDay()];
  return `${day} ${h % 12 || 12}${mi ? `:${String(mi).padStart(2, "0")}` : ""}${h < 12 ? "am" : "pm"}`;
}
