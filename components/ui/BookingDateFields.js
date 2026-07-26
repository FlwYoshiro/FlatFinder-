import React, { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Platform } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import {
  startOfToday,
  startOfDay,
  addDays,
  formatDisplayDate,
  formatDisplayTime,
  toISODateString,
  validateBookingDates,
  MAX_STAY_NIGHTS,
  MAX_ADVANCE_BOOKING_DAYS,
  mergeCheckInDateAndTime,
} from "../../helpers/bookingDates";
import { colors, radius, spacing, typography } from "../../theme";

export function BookingDateFields({ checkIn, checkOut, onChange, errors: externalErrors }) {
  const [showCheckIn, setShowCheckIn] = useState(false);
  const [showCheckOut, setShowCheckOut] = useState(false);
  const [showCheckInTime, setShowCheckInTime] = useState(false);
  const [showCheckOutTime, setShowCheckOutTime] = useState(false);
  const [pendingCheckInTime, setPendingCheckInTime] = useState(null);
  const [pendingCheckOutTime, setPendingCheckOutTime] = useState(null);
  const [hasSelectedCheckInTime, setHasSelectedCheckInTime] = useState(false);
  const [hasSelectedCheckOutTime, setHasSelectedCheckOutTime] = useState(false);

  const validation = validateBookingDates(checkIn, checkOut);
  const errors = { ...validation.errors, ...externalErrors };
  const showCheckInError = Boolean(errors.checkIn && checkIn);
  const showCheckOutError = Boolean(errors.checkOut && checkOut);
  const showCheckInTimeError = Boolean(errors.checkInTime && checkIn);
  const nights = validation.nights;
  const today = startOfToday();
  const minCheckOut = checkIn ? addDays(checkIn, 1) : today;
  const maxCheckIn = addDays(today, MAX_ADVANCE_BOOKING_DAYS);
  const maxCheckOut = checkIn ? addDays(checkIn, MAX_STAY_NIGHTS) : maxCheckIn;
  const checkInPickerValue = checkIn ? startOfDay(checkIn) : today;
  const checkOutPickerValue = checkOut ? startOfDay(checkOut) : minCheckOut;
  const checkInTimeValue = checkIn || pendingCheckInTime || new Date();
  const checkOutTimeValue = checkOut || pendingCheckOutTime || new Date();

  const formatTimeForInput = (date) => {
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (value) => String(value).padStart(2, "0");
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const parseDateInput = (value) => {
    const [year, month, day] = String(value).split("-").map((segment) => Number(segment));
    if (
      Number.isNaN(year)
      || Number.isNaN(month)
      || Number.isNaN(day)
      || month < 1
      || month > 12
      || day < 1
      || day > 31
    ) {
      return null;
    }
    return new Date(year, month - 1, day);
  };

  const parseTimeInput = (value) => {
    const [hours, minutes] = String(value).split(":").map((segment) => Number(segment));
    if (
      Number.isNaN(hours)
      || Number.isNaN(minutes)
      || hours < 0
      || hours > 23
      || minutes < 0
      || minutes > 59
    ) {
      return null;
    }
    const next = new Date();
    next.setHours(hours, minutes, 0, 0);
    return next;
  };

  const formatSelectedTime = (date, pendingTime, hasSelectedTime) => {
    if (!hasSelectedTime) return "Select time";
    if (date) return formatDisplayTime(date);
    if (pendingTime) return formatDisplayTime(pendingTime);
    return "Select time";
  };

  const handleCheckInChange = (event, date) => {
    if (Platform.OS === "android") setShowCheckIn(false);
    if (event?.type === "dismissed" || !date) return;
    const nextIn = mergeCheckInDateAndTime(date, checkIn || pendingCheckInTime || date);
    onChange({ checkIn: nextIn, checkOut });
  };

  const handleCheckOutChange = (event, date) => {
    if (Platform.OS === "android") setShowCheckOut(false);
    if (event?.type === "dismissed" || !date) return;
    const nextOut = mergeCheckInDateAndTime(date, checkOut || pendingCheckOutTime || date);
    onChange({ checkIn, checkOut: nextOut });
  };

  const handleCheckInTimeChange = (event, time) => {
    if (Platform.OS === "android") setShowCheckInTime(false);
    if (event?.type === "dismissed" || !time) return;
    setHasSelectedCheckInTime(true);
    if (!checkIn) {
      setPendingCheckInTime(time);
      return;
    }
    onChange({ checkIn: mergeCheckInDateAndTime(checkIn, time), checkOut });
  };

  const handleCheckOutTimeChange = (event, time) => {
    if (Platform.OS === "android") setShowCheckOutTime(false);
    if (event?.type === "dismissed" || !time) return;
    setHasSelectedCheckOutTime(true);
    if (!checkOut) {
      setPendingCheckOutTime(time);
      return;
    }
    onChange({ checkIn, checkOut: mergeCheckInDateAndTime(checkOut, time) });
  };

  const handleWebCheckInDate = (value) => {
    const nextDate = parseDateInput(value);
    if (nextDate) handleCheckInChange(null, nextDate);
  };

  const handleWebCheckOutDate = (value) => {
    const nextDate = parseDateInput(value);
    if (nextDate) handleCheckOutChange(null, nextDate);
  };

  const handleWebCheckInTime = (value) => {
    const nextTime = parseTimeInput(value);
    if (!nextTime) return;
    setHasSelectedCheckInTime(true);
    if (checkIn) {
      onChange({ checkIn: mergeCheckInDateAndTime(checkIn, nextTime), checkOut });
    } else {
      setPendingCheckInTime(nextTime);
    }
  };

  const handleWebCheckOutTime = (value) => {
    const nextTime = parseTimeInput(value);
    if (!nextTime) return;
    setHasSelectedCheckOutTime(true);
    if (checkOut) {
      onChange({ checkIn, checkOut: mergeCheckInDateAndTime(checkOut, nextTime) });
    } else {
      setPendingCheckOutTime(nextTime);
    }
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
            {checkIn || checkOut
              ? `${formatDisplayDate(checkIn)} at ${formatSelectedTime(checkIn, pendingCheckInTime, hasSelectedCheckInTime)} -> ${formatDisplayDate(checkOut)} at ${formatSelectedTime(checkOut, pendingCheckOutTime, hasSelectedCheckOutTime)}`
              : "Choose dates and times to continue"}
          </Text>
        </View>
      </View>

      <Text style={styles.fieldLabel}>Check-in date</Text>
      {Platform.OS === "web" ? (
        <View style={[styles.dateBtn, showCheckInError && styles.dateBtnError]}>
          <Ionicons name="log-in-outline" size={20} color={colors.primary} />
          {React.createElement("input", {
            "aria-label": "Check-in date",
            type: "date",
            min: toISODateString(today),
            max: toISODateString(maxCheckIn),
            style: webInputStyle,
            value: checkIn ? toISODateString(checkIn) : "",
            onChange: (event) => handleWebCheckInDate(event.target.value),
          })}
        </View>
      ) : (
        <TouchableOpacity
          style={[styles.dateBtn, showCheckInError && styles.dateBtnError]}
          onPress={() => setShowCheckIn(true)}
        >
          <Ionicons name="log-in-outline" size={20} color={colors.primary} />
          <View style={styles.dateBtnText}>
            <Text style={styles.dateMain}>{checkIn ? formatDisplayDate(checkIn) : "Select date"}</Text>
            <Text style={styles.dateHint}>Tap to choose - not before today</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </TouchableOpacity>
      )}
      {showCheckInError ? <Text style={styles.errorText}>{errors.checkIn}</Text> : null}
      {showCheckIn && Platform.OS !== "web" && (
        <DateTimePicker
          value={checkInPickerValue}
          mode="date"
          display={Platform.OS === "ios" ? "inline" : "calendar"}
          minimumDate={today}
          maximumDate={maxCheckIn}
          onChange={handleCheckInChange}
        />
      )}

      <Text style={[styles.fieldLabel, { marginTop: spacing.sm }]}>Check-in time</Text>
      {Platform.OS === "web" ? (
        <View style={[styles.dateBtn, showCheckInTimeError && styles.dateBtnError]}>
          <Ionicons name="time-outline" size={20} color={colors.primary} />
          {React.createElement("input", {
            "aria-label": "Check-in time",
            type: "time",
            step: 60,
            style: webInputStyle,
            value: hasSelectedCheckInTime ? formatTimeForInput(checkIn || pendingCheckInTime) : "",
            onChange: (event) => handleWebCheckInTime(event.target.value),
          })}
        </View>
      ) : (
        <TouchableOpacity
          style={[styles.dateBtn, showCheckInTimeError && styles.dateBtnError]}
          onPress={() => setShowCheckInTime(true)}
        >
          <Ionicons name="time-outline" size={20} color={colors.primary} />
          <View style={styles.dateBtnText}>
            <Text style={styles.dateMain}>{formatSelectedTime(checkIn, pendingCheckInTime, hasSelectedCheckInTime)}</Text>
            <Text style={styles.dateHint}>Arrival time on check-in day</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </TouchableOpacity>
      )}
      {showCheckInTimeError ? <Text style={styles.errorText}>{errors.checkInTime}</Text> : null}
      {showCheckInTime && Platform.OS !== "web" && (
        <DateTimePicker
          value={checkInTimeValue}
          mode="time"
          display="spinner"
          onChange={handleCheckInTimeChange}
        />
      )}

      <Text style={[styles.fieldLabel, { marginTop: spacing.md }]}>Check-out date</Text>
      {Platform.OS === "web" ? (
        <View style={[styles.dateBtn, showCheckOutError && styles.dateBtnError]}>
          <Ionicons name="log-out-outline" size={20} color={colors.accent} />
          {React.createElement("input", {
            "aria-label": "Check-out date",
            type: "date",
            min: toISODateString(minCheckOut),
            max: toISODateString(maxCheckOut),
            style: webInputStyle,
            value: checkOut ? toISODateString(checkOut) : "",
            onChange: (event) => handleWebCheckOutDate(event.target.value),
          })}
        </View>
      ) : (
        <TouchableOpacity
          style={[styles.dateBtn, showCheckOutError && styles.dateBtnError]}
          onPress={() => setShowCheckOut(true)}
        >
          <Ionicons name="log-out-outline" size={20} color={colors.accent} />
          <View style={styles.dateBtnText}>
            <Text style={styles.dateMain}>{checkOut ? formatDisplayDate(checkOut) : "Select date"}</Text>
            <Text style={styles.dateHint}>
              {checkIn ? `Must be after ${formatDisplayDate(addDays(checkIn, 1))}` : "Choose check-in first for exact limits"}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </TouchableOpacity>
      )}
      {showCheckOutError ? <Text style={styles.errorText}>{errors.checkOut}</Text> : null}
      {showCheckOut && Platform.OS !== "web" && (
        <DateTimePicker
          value={checkOutPickerValue < minCheckOut ? minCheckOut : checkOutPickerValue}
          mode="date"
          display={Platform.OS === "ios" ? "inline" : "calendar"}
          minimumDate={minCheckOut}
          maximumDate={maxCheckOut}
          onChange={handleCheckOutChange}
        />
      )}

      <Text style={[styles.fieldLabel, { marginTop: spacing.sm }]}>Check-out time</Text>
      {Platform.OS === "web" ? (
        <View style={styles.dateBtn}>
          <Ionicons name="time-outline" size={20} color={colors.accent} />
          {React.createElement("input", {
            "aria-label": "Check-out time",
            type: "time",
            step: 60,
            style: webInputStyle,
            value: hasSelectedCheckOutTime ? formatTimeForInput(checkOut || pendingCheckOutTime) : "",
            onChange: (event) => handleWebCheckOutTime(event.target.value),
          })}
        </View>
      ) : (
        <TouchableOpacity
          style={styles.dateBtn}
          onPress={() => setShowCheckOutTime(true)}
        >
          <Ionicons name="time-outline" size={20} color={colors.accent} />
          <View style={styles.dateBtnText}>
            <Text style={styles.dateMain}>{formatSelectedTime(checkOut, pendingCheckOutTime, hasSelectedCheckOutTime)}</Text>
            <Text style={styles.dateHint}>Departure time on check-out day</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </TouchableOpacity>
      )}
      {showCheckOutTime && Platform.OS !== "web" && (
        <DateTimePicker
          value={checkOutTimeValue}
          mode="time"
          display="spinner"
          onChange={handleCheckOutTimeChange}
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
    backgroundColor: "#ECFDF5",
    padding: 14,
    borderRadius: radius.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.primaryLight,
  },
  summaryText: { flex: 1 },
  summaryTitle: { fontSize: 15, fontWeight: "700", color: colors.text },
  summarySub: { fontSize: 13, color: colors.primaryDark, marginTop: 4, fontWeight: "600" },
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
  dateBtnError: { borderColor: colors.danger, backgroundColor: "#FEF2F2" },
  dateBtnText: { flex: 1 },
  dateMain: { fontSize: 16, fontWeight: "700", color: colors.text },
  dateHint: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  errorText: { color: colors.danger, fontSize: 12, marginTop: 6, fontWeight: "600" },
});

const webInputStyle = {
  flex: 1,
  width: "100%",
  minWidth: 0,
  border: "none",
  backgroundColor: "transparent",
  color: colors.text,
  fontFamily: "inherit",
  fontSize: 16,
  fontWeight: 700,
  outline: "none",
};
