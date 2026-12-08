import React from "react";
import { Text, View } from "react-native";
import { type ExamQuestion } from "../exams";
import { Action, Input, s } from "./shared";

export function QuestionEditor({
  question: q,
  number,
  onChange,
  onRemove,
}: {
  question: ExamQuestion;
  number: number;
  onChange: (q: ExamQuestion) => void;
  onRemove: () => void;
}) {
  return (
    <View style={s.card}>
      <View style={s.between}>
        <Text style={s.title}>Soru {number}</Text>
        <Action label="Soruyu kaldır" onPress={onRemove} />
      </View>
      <View style={s.row}>
        <Action
          label="Seçenekli"
          primary={q.kind === "choice"}
          onPress={() =>
            onChange({
              ...q,
              kind: "choice",
              options: ["", "", "", ""],
              answer: "",
            })
          }
        />
        <Action
          label="Kısa cevap"
          primary={q.kind === "text"}
          onPress={() =>
            onChange({ ...q, kind: "text", options: [], answer: "" })
          }
        />
        <Action
          label="True / False / Not Given"
          onPress={() =>
            onChange({
              ...q,
              kind: "choice",
              options: ["True", "False", "Not Given"],
              answer: "",
            })
          }
        />
      </View>
      <Input
        label="Paragraf / okuma metni (isteğe bağlı)"
        multiline
        value={q.passage}
        onChange={(passage) => onChange({ ...q, passage })}
      />
      <Input
        label="Soru"
        multiline
        value={q.prompt}
        onChange={(prompt) => onChange({ ...q, prompt })}
      />
      {q.kind === "choice" ? (
        <>
          {q.options.map((option, index) => (
            <View key={index} style={s.field}>
              <Input
                label={`${String.fromCharCode(65 + index)} seçeneği`}
                value={option}
                onChange={(value) => {
                  const options = q.options.map((text, i) =>
                    i === index ? value : text,
                  );
                  onChange({
                    ...q,
                    options,
                    answer: q.answer === option ? value : q.answer,
                  });
                }}
              />
              <Action
                label={
                  q.answer === option && option
                    ? "✓ Doğru cevap"
                    : "Doğru cevap olarak seç"
                }
                primary={!!option && q.answer === option}
                disabled={!option}
                onPress={() => onChange({ ...q, answer: option })}
              />
            </View>
          ))}
          <Action
            label="+ Seçenek"
            disabled={q.options.length >= 8}
            onPress={() => onChange({ ...q, options: [...q.options, ""] })}
          />
        </>
      ) : (
        <Input
          label="Doğru cevap"
          value={q.answer}
          onChange={(answer) => onChange({ ...q, answer })}
        />
      )}
      <Input
        label="Cevap açıklaması (isteğe bağlı)"
        multiline
        value={q.explanation}
        onChange={(explanation) => onChange({ ...q, explanation })}
      />
    </View>
  );
}
