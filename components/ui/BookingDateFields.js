import { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Platform } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import {
  startOfToday,
  startOfDay,
  addDays,
  formatDisplayDate,
  formatDisplayTime,
  validateBookingDates,
  defaultCheckOutAfter,
  MAX_STAY_NIGHTS,
  MAX_ADVANCE_BOOKING_DAYS,
  mergeCheckInDateAndTime,
} from "../../helpers/bookingDates";
import { colors, radius, spacing, typography } from "../../theme";

export function BookingDateFields({ checkIn, checkOut, onChange, errors: externalErrors }) {
  const [showCheckIn, setShowCheckIn] = useState(false);
  const [showCheckOut, setShowCheckOut] = useState(false);
  const [showCheckInTime, setShowCheckInTime] = useState(false);

  const validation = validateBookingDates(checkIn, checkOut);
  const errors = { ...validation.errors, ...externalErrors };
  const nights = validation.nights;
  const today = startOfToday();
  const minCheckOut = addDays(checkIn, 1);
  const maxCheckIn = addDays(today, MAX_ADVANCE_BOOKING_DAYS);
  const maxCheckOut = addDays(checkIn, MAX_STAY_NIGHTS);

  const handleCheckInChange = (event, date) => {
    if (Platform.OS === "android") setShowCheckIn(false);
    if (event?.type === "dismissed" || !date) return;
    const nextIn = mergeCheckInDateAndTime(date, checkIn);
    const nextOut = defaultCheckOutAfter(startOfDay(nextIn), checkOut);
    onChange({ checkIn: nextIn, checkOut: nextOut });
  };

  const handleCheckOutChange = (event, date) => {
    if (Platform.OS === "android") setShowCheckOut(false);
    if (event?.type === "dismissed" || !date) return;
    onChange({ checkIn, checkOut: startOfDay(date) });
  };

  const handleCheckInTimeChange = (event, time) => {
    if (Platform.OS === "android") setShowCheckInTime(false);
    if (event?.type === "dismissed" || !time) return;
    onChange({
      checkIn: mergeCheckInDateAndTime(checkIn, time),
      checkOut,
    });
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.summaryCard}>
        <Ionicons name="calendar" size={20} color={colors.primary} />
        <View style={styles.summaryText}>
          <Text style={styles.summaryTitle}>
            {nights > 0
              ? `${nights} night${nights > 1 ? "s" : ""}${validation.valid ? " · valid" : " · fix dates"}`
              : "Select check-in & check-out"}
          </Text>
          <Text style={styles.summarySub}>
            {formatDisplayDate(checkIn)} at {formatDisplayTime(checkIn)} → {formatDisplayDate(checkOut)}
          </Text>
        </View>
      </View>

      <Text style={styles.fieldLabel}>Check-in date</Text>
      <TouchableOpacity
        style={[styles.dateBtn, errors.checkIn && styles.dateBtnError]}
        onPress={() => setShowCheckIn(true)}
      >
        <Ionicons name="log-in-outline" size={20} color={colors.primary} />
        <View style={styles.dateBtnText}>
          <Text style={styles.dateMain}>{formatDisplayDate(checkIn)}</Text>
          <Text style={styles.dateHint}>Tap to change · not before today</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </TouchableOpacity>
      {errors.checkIn ? <Text style={styles.errorText}>{errors.checkIn}</Text> : null}
      {showCheckIn && (
        <DateTimePicker
          value={startOfDay(checkIn)}
          mode="date"
          display={Platform.OS === "ios" ? "spinner" : "default"}
          minimumDate={today}
          maximumDate={maxCheckIn}
          onChange={handleCheckInChange}
        />
      )}

      <Text style={[styles.fieldLabel, { marginTop: spacing.sm }]}>Check-in time</Text>
      <TouchableOpacity
        style={styles.dateBtn}
        onPress={() => setShowCheckInTime(true)}
      >
        <Ionicons name="time-outline" size={20} color={colors.primary} />
        <View style={styles.dateBtnText}>
          <Text style={styles.dateMain}>{formatDisplayTime(checkIn)}</Text>
          <Text style={styles.dateHint}>Arrival time on check-in day</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </TouchableOpacity>
      {showCheckInTime && (
        <DateTimePicker
          value={checkIn}
          mode="time"
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={handleCheckInTimeChange}
        />
      )}

      <Text style={[styles.fieldLabel, { marginTop: spacing.md }]}>Check-out date</Text>
      <TouchableOpacity
        style={[styles.dateBtn, errors.checkOut && styles.dateBtnError]}
        onPress={() => setShowCheckOut(true)}
      >
        <Ionicons name="log-out-outline" size={20} color={colors.accent} />
        <View style={styles.dateBtnText}>
          <Text style={styles.dateMain}>{formatDisplayDate(checkOut)}</Text>
          <Text style={styles.dateHint}>
            Must be after {formatDisplayDate(addDays(checkIn, 1))}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </TouchableOpacity>
      {errors.checkOut ? <Text style={styles.errorText}>{errors.checkOut}</Text> : null}
      {showCheckOut && (
        <DateTimePicker
          value={checkOut < minCheckOut ? minCheckOut : checkOut}
          mode="date"
          display={Platform.OS === "ios" ? "spinner" : "default"}
          minimumDate={minCheckOut}
          maximumDate={maxCheckOut}
          onChange={handleCheckOutChange}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%" },
  summaryCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.primaryMuted,
    padding: 14,
    borderRadius: radius.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.primaryLight,
  },
  summaryText: { flex: 1 },
  summaryTitle: { fontSize: 15, fontWeight: "700", color: colors.text },
  summarySub: { fontSize: 13, color: colors.textSecondary, marginTop: 4, fontWeight: "600" },
  fieldLabel: { ...typography.label, color: colors.textMuted, marginBottom: 6 },
  dateBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dateBtnError: { borderColor: colors.danger, backgroundColor: colors.surface },
  dateBtnText: { flex: 1 },
  dateMain: { fontSize: 16, fontWeight: "700", color: colors.text },
  dateHint: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  errorText: { color: colors.danger, fontSize: 12, marginTop: 6, fontWeight: "600" },
});
