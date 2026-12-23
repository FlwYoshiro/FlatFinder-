import { View, Text, TextInput, TouchableOpacity, StyleSheet, Platform } from "react-native";

let Slider = null;
if (Platform.OS !== "web") {
  Slider = require("@react-native-community/slider").default;
}
import { colors, radius, typography } from "../../theme";

/**
 * Monthly offer price — native slider + step buttons + numeric input.
 */
export function PriceOfferSlider({
  min,
  max,
  value,
  onChange,
  suggested,
  label = "Your offer (Rs./month)",
  step = 500,
}) {
  const safeMin = Math.min(min, max);
  const safeMax = Math.max(min, max);
  const clamped = Math.min(safeMax, Math.max(safeMin, value));

  const snap = (n) => {
    const rounded = Math.round(n / step) * step;
    onChange(Math.min(safeMax, Math.max(safeMin, rounded)));
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <Text style={styles.label}>{label}</Text>
        {suggested != null && (
          <Text style={styles.suggested}>Listed Rs.{suggested.toLocaleString()}</Text>
        )}
      </View>

      <Text style={styles.bigPrice}>Rs. {clamped.toLocaleString()}</Text>

      {Slider ? (
        <View style={styles.sliderRow}>
          <Text style={styles.bound}>{(safeMin / 1000).toFixed(0)}k</Text>
          <Slider
            style={styles.slider}
            minimumValue={safeMin}
            maximumValue={safeMax}
            value={clamped}
            step={step}
            minimumTrackTintColor={colors.primary}
            maximumTrackTintColor={colors.border}
            thumbTintColor={colors.primary}
            onValueChange={(v) => snap(v)}
          />
          <Text style={styles.bound}>{(safeMax / 1000).toFixed(0)}k</Text>
        </View>
      ) : (
        <WebTrack
          min={safeMin}
          max={safeMax}
          value={clamped}
          step={step}
          onChange={snap}
        />
      )}

      <View style={styles.controls}>
        <TouchableOpacity
          style={styles.ctrlBtn}
          onPress={() => snap(clamped - step)}
          disabled={clamped <= safeMin}
        >
          <Text style={styles.ctrlText}>−</Text>
        </TouchableOpacity>
        <TextInput
          style={styles.input}
          value={String(clamped)}
          onChangeText={(t) => {
            const n = parseInt(t.replace(/\D/g, ""), 10);
            if (!isNaN(n)) snap(n);
          }}
          keyboardType="number-pad"
        />
        <TouchableOpacity
          style={styles.ctrlBtn}
          onPress={() => snap(clamped + step)}
          disabled={clamped >= safeMax}
        >
          <Text style={styles.ctrlText}>+</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function WebTrack({ min, max, value, step, onChange }) {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <View style={styles.webTrackWrap}>
      <TouchableOpacity
        style={styles.webTrack}
        activeOpacity={1}
        onPress={(e) => {
          const { locationX, target } = e.nativeEvent;
          const w = target?.offsetWidth || 280;
          const ratio = Math.min(1, Math.max(0, locationX / w));
          onChange(min + ratio * (max - min));
        }}
      >
        <View style={[styles.webFill, { width: `${pct}%` }]} />
      </TouchableOpacity>
      <Text style={styles.webBounds}>
        Rs.{min.toLocaleString()} – Rs.{max.toLocaleString()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 8 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 4 },
  label: { ...typography.h3, color: colors.text, flex: 1 },
  suggested: { fontSize: 12, color: colors.textSecondary, fontWeight: "600" },
  bigPrice: { fontSize: 28, fontWeight: "800", color: colors.primary, marginVertical: 12 },
  sliderRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  slider: { flex: 1, height: Platform.OS === "ios" ? 40 : 48 },
  bound: { fontSize: 11, color: colors.textMuted, width: 28, textAlign: "center" },
  controls: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8 },
  ctrlBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  ctrlText: { color: colors.onPrimary, fontSize: 22, fontWeight: "700" },
  webTrackWrap: { marginVertical: 8 },
  webTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border,
    overflow: "hidden",
  },
  webFill: { height: "100%", backgroundColor: colors.primary },
  webBounds: { fontSize: 11, color: colors.textMuted, marginTop: 6, textAlign: "center" },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
    color: colors.text,
    backgroundColor: colors.surface,
  },
});
