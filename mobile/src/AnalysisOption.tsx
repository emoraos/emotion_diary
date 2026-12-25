import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Check } from "lucide-react-native";
import { COLORS as C, type State } from "./types";
import { s as u } from "./ui";

export function AnalysisOption({
  data,
  value,
  onChange,
  busy,
}: {
  data: State;
  value: boolean;
  onChange: (value: boolean) => void;
  busy: boolean;
}) {
  const automatic = data.user.analysisEnabled;
  const ready = data.config.finnoxReady;
  const checked = ready && (automatic || value);
  const disabled = busy || automatic || !ready;
  const hint = !ready
    ? "情绪分析暂不可用，请在设置中检查 Finnox 配置。日记可正常保存。"
    : automatic
      ? "已开启自动情绪分析，每次保存都会将附件发送至 Finnox。"
      : "仅本次保存时将附件发送至 Finnox 分析，可能消耗额度。";
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel="保存后分析情绪"
      accessibilityHint={hint}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={styles.row}
    >
      <View style={{ flex: 1 }}>
        <Text style={u.rowTitle}>保存后分析情绪</Text>
        <Text style={u.rowSubtitle}>{hint}</Text>
      </View>
      <View style={[styles.box, checked && styles.checked, disabled && styles.locked]}>
        {checked && <Check size={16} strokeWidth={3} color="white" />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 16, paddingVertical: 12 },
  box: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: C.outline,
    alignItems: "center",
    justifyContent: "center",
  },
  checked: { backgroundColor: C.primary, borderColor: C.primary },
  locked: { opacity: 0.65 },
});
