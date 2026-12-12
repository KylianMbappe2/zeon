/** 1350 → "$1,350" */
export const money = (n: number) => `$${n.toLocaleString("en-US")}`;

/** The same text with "1,350" as "1350", to compare prices a model wrote. */
export const plainNumbers = (text: string) => text.replace(/(\d),(?=\d{3})/g, "$1");
