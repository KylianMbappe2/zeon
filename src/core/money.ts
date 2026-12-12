/** 1350 → "$1,350"; 4978.2 → "$4,978.20" */
export const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;

/** The same text with "1,350" as "1350", to compare prices a model wrote. */
export const plainNumbers = (text: string) => text.replace(/(\d),(?=\d{3})/g, "$1");
