// Dependency-free, so the offline scripts can use these too.

export type Lang = "es" | "en";

/** A name in every site language. */
export type Label = Record<Lang, string>;
