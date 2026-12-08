import { theme } from "./theme";
import React from "react";
import { Platform, Text } from "react-native";
import { tokenize, Token, Word, StoryNote } from "./model";
export function ReadingText({
  text,
  savedWords,
  savedNotes = [],
  selectedStart,
  onPick,
  fontSize = 22,
  lineHeight = 1.9,
}: {
  text: string;
  savedWords: Word[];
  savedNotes?: StoryNote[];
  selectedStart?: number;
  onPick: (token: Token) => void;
  fontSize?: number;
  lineHeight?: number;
  // Highlighting needs the desktop app's level service; the experimental mobile
  // reader leaves it out.
  hardWords?: Map<string, string>;
}) {
  const saved = new Map(
    savedWords.map((word) => [word.word.toLocaleLowerCase("en"), word]),
  );
  const noteRanges = savedNotes.flatMap((note) => {
    const start = text.indexOf(note.selection);
    return start < 0 ? [] : [{ start, end: start + note.selection.length }];
  });
  return (
    <Text
      android_hyphenationFrequency="none"
      textBreakStrategy="simple"
      style={{
        fontFamily: Platform.OS === "android" ? "serif" : "Georgia",
        fontSize,
        lineHeight: fontSize * lineHeight,
        color: theme.ink,
        marginTop: 25,
      }}
    >
      {tokenize(text).map((token, index) =>
        token.isWord ? (
          <Text
            key={index}
            accessibilityRole="button"
            accessibilityLabel={
              saved.get(token.text.toLocaleLowerCase("en"))?.meaning
                ? `${token.text}: ${saved.get(token.text.toLocaleLowerCase("en"))?.meaning}`
                : `${token.text} kelimesini seç`
            }
            onPress={() => onPick(token)}
            style={{
              backgroundColor:
                selectedStart === token.start
                  ? theme.amber
                  : saved.has(token.text.toLocaleLowerCase("en"))
                    ? theme.accentSoft
                    : noteRanges.some(
                          (range) =>
                            token.start < range.end && token.end > range.start,
                        )
                      ? theme.highlight
                      : undefined,
            }}
          >
            {token.text}
          </Text>
        ) : (
          token.text
        ),
      )}
    </Text>
  );
}
