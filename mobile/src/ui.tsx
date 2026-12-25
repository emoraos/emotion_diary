import React from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Modal,
  ScrollView,
  type ScrollViewInstance,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  TextInput,
  Switch,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { X, Heart } from "lucide-react-native";
import Svg, { G, Path, Ellipse } from "react-native-svg";
import { COLORS as C, MOODS, Mood } from "./types";
export function Face({
  mood = "calm",
  size = 44,
}: {
  mood?: Mood;
  size?: number;
}) {
  const ink = "#453857";
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path
        fill={MOODS[mood].color}
        d="M1 26C1 12 11 2 24 2s23 10 23 24-10 20-23 20S1 40 1 26Z"
      />
      <Path
        d="M9 15q3-6 10-7"
        stroke="#FFFFFF"
        strokeOpacity={0.45}
        strokeWidth={3.5}
        strokeLinecap="round"
        fill="none"
      />
      <Ellipse cx={10} cy={28} rx={4} ry={2.5} fill="#F57F86" opacity={0.52} />
      <Ellipse cx={38} cy={28} rx={4} ry={2.5} fill="#F57F86" opacity={0.52} />
      <G stroke={ink} strokeWidth={2.2} strokeLinecap="round" fill="none">
        {mood === "happy" && (
          <>
            <Path d="M12 22q3-6 7 0m10 0q3-6 7 0" />
            <Path d="M17 28q7 13 14 0z" fill={ink} strokeLinejoin="round" />
          </>
        )}
        {mood === "loved" && (
          <>
            <Path
              d="M15 26q-8-6-5-9 2-2 5 1 3-3 5-1 3 3-5 9M33 26q-8-6-5-9 2-2 5 1 3-3 5-1 3 3-5 9"
              fill="#A93960"
              stroke="none"
            />
            <Path d="M18 30q6 6 12 0" />
          </>
        )}
        {mood === "calm" && (
          <Path d="M12 21q3 4 7 0m10 0q3 4 7 0M20 29q4 4 8 0" />
        )}
        {mood === "tired" && (
          <>
            <Path d="M12 22h7m10 0h7" />
            <Ellipse
              cx={24}
              cy={31}
              rx={2.3}
              ry={3.1}
              fill={ink}
              stroke="none"
            />
          </>
        )}
        {(mood === "sad" || mood === "anxious") && (
          <>
            <Path
              d={
                mood === "sad"
                  ? "M13 18l5-2m12 0l5 2M18 33q6-6 12 0"
                  : "M13 16l5 2m12 0l5-2M18 32q3-4 6 0t6 0"
              }
            />
            <Path d="M16 23v1m16-1v1" strokeWidth={3.4} />
          </>
        )}
      </G>
    </Svg>
  );
}
export function Avatar({
  name,
  color = "purple",
  size = 43,
}: {
  name: string;
  color?: string;
  size?: number;
}) {
  const [background, foreground] =
    color === "mint"
      ? [C.primarySoft, C.primaryInk]
      : color === "pink"
        ? [C.warmSoft, C.warm]
        : [C.selected, C.primaryInk];
  return (
    <View
      style={[
        s.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: background,
        },
      ]}
    >
      <Text
        style={{
          fontSize: size * 0.36,
          color: foreground,
          fontWeight: "600",
        }}
      >
        {name.slice(0, 1)}
      </Text>
      <Text style={[s.avatarStar, { right: size * 0.06, top: size * 0.06 }]}>
        ✦
      </Text>
    </View>
  );
}
export function MoodPill({ mood }: { mood: Mood | null }) {
  return mood ? (
    <View style={[s.moodPill, { backgroundColor: MOODS[mood].soft }]}>
      <Face mood={mood} size={18} />
      <Text style={s.moodLabel}>{MOODS[mood].label}</Text>
    </View>
  ) : null;
}
export function Button({
  title,
  onPress,
  disabled = false,
  secondary = false,
  icon,
  loading = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  icon?: React.ReactNode;
  loading?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        secondary && s.secondary,
        (disabled || loading) && { opacity: 0.5 },
        pressed && { opacity: 0.75 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={secondary ? C.primary : "white"} />
      ) : (
        icon
      )}
      <Text style={[s.buttonText, secondary && { color: C.primary }]}>
        {title}
      </Text>
    </Pressable>
  );
}
export function IconButton({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={10}
      style={({ pressed }) => [s.iconButton, pressed && { opacity: 0.5 }]}
    >
      {children}
    </Pressable>
  );
}
export function Sheet({
  title,
  subtitle,
  onClose,
  children,
  footer,
  contentKey,
  scrollRef,
}: {
  title: string | React.ReactElement;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  contentKey?: string;
  scrollRef?: React.Ref<ScrollViewInstance>;
}) {
  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView edges={["bottom", "top"]} style={s.sheet}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={s.sheetHeader}>
            <View style={{ flex: 1 }}>
              {typeof title === "string" ? (
                <Text style={s.sheetTitle}>{title}</Text>
              ) : (
                title
              )}
              {subtitle && <Text style={s.sheetSubtitle}>{subtitle}</Text>}
            </View>
            <IconButton label="关闭" onPress={onClose}>
              <View style={s.closeCircle}>
                <X size={19} color={C.text} />
              </View>
            </IconButton>
          </View>
          <ScrollView
            key={contentKey}
            ref={scrollRef}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={s.sheetBody}
          >
            {children}
          </ScrollView>
          {footer && <View style={s.sheetFooter}>{footer}</View>}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}
export function Field({
  label,
  value,
  onChange,
  placeholder,
  multiline = false,
  maxLength = 10000,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  maxLength?: number;
}) {
  return (
    <View style={{ marginBottom: 18 }}>
      <Text style={s.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={C.placeholder}
        selectionColor={C.primary}
        maxLength={maxLength}
        multiline={multiline}
        style={[
          s.input,
          multiline && {
            minHeight: 120,
            textAlignVertical: "top",
            lineHeight: 26,
          },
        ]}
      />
    </View>
  );
}
export function ToggleRow({
  title,
  subtitle,
  value,
  onChange,
}: {
  title: string;
  subtitle?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={s.toggleRow}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={s.rowTitle}>{title}</Text>
        {subtitle && <Text style={s.rowSubtitle}>{subtitle}</Text>}
      </View>
      <Switch
        accessibilityLabel={title}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: C.outline, true: C.primary }}
        thumbColor="white"
      />
    </View>
  );
}
export function MoodPicker({
  value,
  onChange,
}: {
  value: Mood | null;
  onChange: (m: Mood) => void;
}) {
  return (
    <View style={s.moodPicker}>
      {(Object.keys(MOODS) as Mood[]).map((m) => (
        <Pressable
          key={m}
          accessibilityRole="button"
          accessibilityLabel={MOODS[m].label}
          accessibilityState={{ selected: value === m }}
          onPress={() => onChange(m)}
          style={({ pressed }) => [
            s.moodOption,
            value === m && s.moodSelected,
            pressed && { opacity: 0.7 },
          ]}
        >
          <Face mood={m} size={38} />
          <Text
            style={[
              s.moodOptionText,
              value === m && { fontWeight: "600", color: C.primary },
            ]}
          >
            {MOODS[m].label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
export function Empty({
  title = "先留一点空白",
  text = "把生活的小瞬间，慢慢记录下来。",
}: {
  title?: string;
  text?: string;
}) {
  return (
    <View style={s.empty}>
      <Heart color={C.icon} size={36} strokeWidth={1.3} />
      <Text style={s.emptyTitle}>{title}</Text>
      <Text style={s.emptyText}>{text}</Text>
    </View>
  );
}
export const s = StyleSheet.create({
  avatar: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  avatarStar: { position: "absolute", fontSize: 14, color: C.gold },
  moodPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
    paddingLeft: 5,
    paddingRight: 10,
    borderRadius: 18,
  },
  moodLabel: { fontSize: 12, color: C.text },
  button: {
    minHeight: 46,
    backgroundColor: C.primary,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  secondary: {
    backgroundColor: C.primarySoft,
  },
  buttonText: {
    flexShrink: 1,
    textAlign: "center",
    color: "white",
    fontSize: 15,
    fontWeight: "600",
  },
  iconButton: {
    height: 38,
    minWidth: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  closeCircle: {
    backgroundColor: C.surface,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  sheet: { flex: 1, backgroundColor: "white" },
  sheetHeader: {
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.line,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  sheetTitle: { fontSize: 21, fontWeight: "700", color: C.dark },
  sheetSubtitle: { fontSize: 13, lineHeight: 20, color: C.muted, marginTop: 5 },
  sheetBody: { padding: 18, paddingBottom: 32 },
  sheetFooter: {
    padding: 18,
    paddingHorizontal: 22,
    borderTopWidth: 1,
    borderTopColor: C.line,
    flexDirection: "row",
    gap: 12,
  },
  fieldLabel: {
    fontSize: 14,
    color: C.dark,
    marginBottom: 9,
    fontWeight: "500",
  },
  input: {
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 14,
    color: C.dark,
    fontSize: 16,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 17,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  rowTitle: { fontSize: 15, color: C.dark, fontWeight: "500" },
  rowSubtitle: { fontSize: 12, lineHeight: 20, color: C.muted, marginTop: 5 },
  moodPicker: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-around",
    gap: 3,
    marginVertical: 7,
  },
  moodOption: {
    alignItems: "center",
    gap: 8,
    paddingVertical: 10,
    flex: 1,
    minWidth: 41,
    borderWidth: 1,
    borderColor: "transparent",
    borderRadius: 12,
  },
  moodSelected: { backgroundColor: C.primarySoft, borderColor: C.selectedLine },
  moodOptionText: { fontSize: 12, color: C.text },
  empty: { paddingVertical: 55, alignItems: "center", gap: 15 },
  emptyTitle: { fontSize: 18, color: C.text, fontWeight: "500" },
  emptyText: {
    fontSize: 14,
    color: C.muted,
    textAlign: "center",
    lineHeight: 23,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: C.dark,
    marginVertical: 16,
  },
  hint: { fontSize: 12, lineHeight: 21, color: C.muted },
  error: {
    color: C.error,
    fontSize: 13,
    lineHeight: 21,
    backgroundColor: C.errorSoft,
    padding: 12,
    borderRadius: 10,
    marginTop: 15,
  },
  separator: { height: 1, backgroundColor: C.line, marginVertical: 20 },
});
