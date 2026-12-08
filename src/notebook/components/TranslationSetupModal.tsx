import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { TranslationSetupController } from "../hooks/useTranslationSetup";
import { colors, styles } from "../styles";
import { Button } from "./ui";

export function TranslationSetupModal({
  controller: c,
}: {
  controller: TranslationSetupController;
}) {
  const status = c.status;
  const installing = !!status?.installing;
  const ready = !!status?.ready;
  return (
    <Modal
      visible={c.open}
      transparent
      animationType="fade"
      onRequestClose={c.close}
    >
      <View style={styles.overlay}>
        <View style={[styles.modal, styles.confirmModal]}>
          <View style={styles.modalHeader}>
            <Text style={styles.h2}>Türkçe çeviri</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Türkçe çeviri penceresini kapat"
              onPress={c.close}
              style={styles.closeButton}
            >
              <Text style={styles.closeText}>×</Text>
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={[
              styles.modalBody,
              { paddingTop: 20, gap: 12 },
            ]}
          >
            {ready ? (
              <Text style={styles.muted}>
                Türkçe çeviri kurulu. Kelimelerim &gt; Eksikleri tamamla ile
                anlam ve örnek çevirileri bu bilgisayarda yapılır.
              </Text>
            ) : (
              <Text style={styles.muted}>
                Kelime anlamlarını ve örnek cümleleri Türkçeye bu bilgisayarda
                çevirmek için bir kez kurulum gerekir. Windows’ta yaklaşık 1 GB
                (Linux’ta ekran kartı kütüphaneleriyle birlikte birkaç GB) ve
                10-20 dakika sürebilir. Kurulumdan sonra çeviri internetsiz
                çalışır; metinlerin hiçbir yere gönderilmez. Kurulum sürerken
                uygulamayı kullanmaya devam edebilirsin.
              </Text>
            )}
            {installing && status && (
              <View style={{ gap: 8 }} accessibilityLiveRegion="polite">
                {status.steps.map((label, index) => (
                  <View key={label} style={s.step}>
                    <Text
                      style={[
                        s.mark,
                        index < status.step && { color: colors.success },
                      ]}
                    >
                      {index < status.step
                        ? "✓"
                        : index === status.step
                          ? "…"
                          : "○"}
                    </Text>
                    <Text
                      style={[
                        s.label,
                        index === status.step && { fontWeight: "700" },
                        index > status.step && { color: colors.muted },
                      ]}
                    >
                      {label}
                    </Text>
                    {index === status.step && (
                      <ActivityIndicator size="small" color={colors.blue} />
                    )}
                  </View>
                ))}
              </View>
            )}
            {!!c.error && !installing && (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {c.error} İnternet bağlantını kontrol edip yeniden dene;
                tamamlanan adımlar tekrar indirilmez.
              </Text>
            )}
            {!status && !c.error && <ActivityIndicator color={colors.blue} />}
            <View style={styles.actions}>
              {status && !ready && !installing && (
                <Button
                  onPress={() => {
                    void c.install();
                  }}
                >
                  {c.error ? "Yeniden dene" : "Kurulumu başlat"}
                </Button>
              )}
              <Button secondary onPress={c.close}>
                {installing ? "Arka planda sürsün" : "Kapat"}
              </Button>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
const s = StyleSheet.create({
  step: { flexDirection: "row", alignItems: "center", gap: 10 },
  mark: { width: 18, fontSize: 15, color: colors.ink, textAlign: "center" },
  label: { fontSize: 15, color: colors.ink },
});
