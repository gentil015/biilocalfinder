export type PrivacySection = { id: string; title: string; text?: string; items?: string[]; after?: string };
export type PrivacyText = { title: string; intro: string; updated: string; date: string; contents: string; language: string; write: string; sections: PrivacySection[] };
