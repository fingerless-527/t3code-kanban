import { useLocale } from "gt-react-native";

export type KanbanLang = "zh" | "en";

/** Follows the app's language like the web board: Chinese or English. */
export function useKanbanLang(): KanbanLang {
  return useLocale().toLowerCase().startsWith("zh") ? "zh" : "en";
}

export function tk(lang: KanbanLang, zh: string, en: string): string {
  return lang === "zh" ? zh : en;
}
