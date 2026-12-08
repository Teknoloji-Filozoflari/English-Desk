import { Platform } from "react-native";
import { LEVELS } from "./model";

export type TextLevel = {
  estimate: string;
  rated: number;
  unrated: number;
  coverage: Record<string, number>;
  words: Record<string, string>;
};
export const textLevelAvailable = Platform.OS === "web";
export async function fetchTextLevel(
  text: string,
  signal?: AbortSignal,
): Promise<TextLevel> {
  const response = await fetch("/api/text/level", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
    signal,
  });
  if (!response.headers.get("content-type")?.includes("application/json"))
    throw new Error("Seviye tahmini yalnız masaüstü uygulamasında çalışır.");
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "Seviye hesaplanamadı.");
  return result;
}
// True when a word's level is above the reader's level.
export const aboveLevel = (wordLevel: string, readerLevel: string) =>
  LEVELS.indexOf(wordLevel as (typeof LEVELS)[number]) >
  LEVELS.indexOf(readerLevel as (typeof LEVELS)[number]);
