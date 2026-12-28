export type LegalSection = { id: string; title: string; text?: string; items?: string[]; after?: string };
export type LegalText = { title: string; intro: string; updated: string; date: string; contents: string; language: string; write: string; version?: string; sections: LegalSection[] };
