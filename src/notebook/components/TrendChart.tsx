import { StyleSheet, Text, View } from "react-native";
import { theme } from "../../theme";
import { styles } from "../styles";

type Day = {
  day: string;
  total: number;
  right: number;
  percent: number | null;
};

// Daily answers as stacked columns: correct answers at the bottom, misses on
// top. Each column carries its numbers for screen readers.
export function TrendChart({ days }: { days: Day[] }) {
  const max = Math.max(1, ...days.map((day) => day.total));
  return (
    <View style={{ gap: 10 }}>
      <View style={s.chart}>
        {days.map((day) => {
          const wrong = day.total - day.right;
          return (
            <View
              key={day.day}
              accessible
              accessibilityLabel={`${day.day} cevap başarısı: ${
                day.total ? `${day.right}/${day.total} doğru` : "kayıt yok"
              }`}
              style={s.column}
            >
              <View style={s.bar}>
                {!!wrong && (
                  <View
                    style={[
                      s.segment,
                      {
                        height: `${(wrong / max) * 100}%`,
                        backgroundColor: theme.danger,
                        opacity: 0.75,
                      },
                    ]}
                  />
                )}
                {!!day.right && (
                  <View
                    style={[
                      s.segment,
                      {
                        height: `${(day.right / max) * 100}%`,
                        backgroundColor: theme.success,
                      },
                    ]}
                  />
                )}
              </View>
              <Text style={s.count}>{day.total || ""}</Text>
              <Text style={s.label}>{Number(day.day.slice(8))}</Text>
            </View>
          );
        })}
      </View>
      <View style={s.legend}>
        <View style={[s.swatch, { backgroundColor: theme.success }]} />
        <Text style={styles.hint}>Doğru / hatırlandı</Text>
        <View
          style={[s.swatch, { backgroundColor: theme.danger, opacity: 0.75 }]}
        />
        <Text style={styles.hint}>Yanlış / tekrar</Text>
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  chart: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: theme.line,
  },
  column: { flex: 1, alignItems: "center", gap: 4, minWidth: 14 },
  bar: {
    width: "100%",
    maxWidth: 28,
    height: 120,
    justifyContent: "flex-end",
    borderRadius: 4,
    overflow: "hidden",
    backgroundColor: theme.background,
  },
  segment: { width: "100%" },
  count: { fontSize: 11, color: theme.muted, minHeight: 14 },
  label: { fontSize: 11, color: theme.muted },
  legend: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  swatch: { width: 12, height: 12, borderRadius: 3 },
});
