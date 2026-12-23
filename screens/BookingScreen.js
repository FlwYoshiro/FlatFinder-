import { createElement, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { calculateBookingQuote } from "../helpers/bookingQuote";
import {
  addDays,
  defaultCheckOutAfter,
  MAX_ADVANCE_BOOKING_DAYS,
  MAX_STAY_NIGHTS,
  parseLocalDateInput,
  startOfToday,
  toISODateString,
  validateBookingDates,
} from "../helpers/bookingDates";
import { createBookingRequest } from "../services/bookingService";
import { auth } from "../config/firebase";
import { showAlert } from "../helpers/showAlert";
import { GlassCard } from "../components/ui/GlassCard";
import { ListingImage } from "../components/ListingImage";
import { colorScheme, colors, radius, spacing } from "../theme";

function formatNpr(amount) {
  return `NPR ${Number(amount).toLocaleString("en-IN")}`;
}

function formatDate(date) {
  return date.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export default function BookingScreen({ route, navigation }) {
  const listing = route.params?.listing;
  const [dates, setDates] = useState(() => {
    const moveInDate = addDays(startOfToday(), 7);
    return { moveInDate, moveOutDate: addDays(moveInDate, 7) };
  });
  const [activeDatePicker, setActiveDatePicker] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const dateValidation = useMemo(
    () => validateBookingDates(dates.moveInDate, dates.moveOutDate),
    [dates]
  );
  const payment = useMemo(() => {
    if (!dateValidation.valid) return null;
    try {
      return calculateBookingQuote(
        listing?.price,
        toISODateString(dates.moveInDate),
        toISODateString(dates.moveOutDate)
      );
    } catch {
      return null;
    }
  }, [listing?.price, dates, dateValidation]);

  const handleCreateRequest = async () => {
    if (!auth.currentUser) {
      navigation.navigate("Login");
      return;
    }
    if (!listing?.id || !payment) {
      showAlert("Booking unavailable", "This property does not have a valid monthly rent.");
      return;
    }
    setSubmitting(true);
    try {
      const result = await createBookingRequest({
        listingId: listing.id,
        moveInDate: toISODateString(dates.moveInDate),
        moveOutDate: toISODateString(dates.moveOutDate),
      });
      navigation.replace("BookingDetails", { bookingId: result.bookingId });
    } catch (error) {
      showAlert("Could not request this booking", error.message || "Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const renderDateControl = (field, label, icon) => {
    const minDate = field === "moveInDate"
      ? startOfToday()
      : addDays(dates.moveInDate, 1);
    const maxDate = field === "moveInDate"
      ? addDays(startOfToday(), MAX_ADVANCE_BOOKING_DAYS)
      : addDays(dates.moveInDate, MAX_STAY_NIGHTS);

    if (Platform.OS === "web") {
      return (
        <View key={field} style={styles.dateButton}>
          <View style={styles.dateIcon}>
            <Ionicons name={icon} size={20} color={colors.accentBlue} />
          </View>
          <View style={styles.dateCopy}>
            <Text style={styles.dateLabel}>{label}</Text>
            {createElement("input", {
              type: "date",
              value: toISODateString(dates[field]),
              min: toISODateString(minDate),
              max: toISODateString(maxDate),
              "aria-label": label,
              onChange: (event) => {
                const selectedDate = parseLocalDateInput(event.target.value);
                if (!selectedDate) return;
                setDates((previous) => field === "moveInDate"
                  ? {
                      moveInDate: selectedDate,
                      moveOutDate: defaultCheckOutAfter(selectedDate, previous.moveOutDate),
                    }
                  : { ...previous, moveOutDate: selectedDate });
              },
              style: {
                boxSizing: "border-box",
                width: "100%",
                minWidth: 0,
                height: 38,
                padding: "6px 8px",
                border: `1px solid ${colors.border}`,
                borderRadius: 10,
                backgroundColor: colors.surface,
                color: colors.text,
                fontFamily: "inherit",
                fontSize: 14,
                colorScheme,
              },
            })}
          </View>
        </View>
      );
    }

    return (
      <TouchableOpacity
        key={field}
        style={styles.dateButton}
        onPress={() => setActiveDatePicker(field)}
      >
        <View style={styles.dateIcon}>
          <Ionicons name={icon} size={20} color={colors.accentBlue} />
        </View>
        <View style={styles.dateCopy}>
          <Text style={styles.dateLabel}>{label}</Text>
          <Text style={styles.dateValue}>{formatDate(dates[field])}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </TouchableOpacity>
    );
  };

  if (!listing) {
    return (
      <View style={styles.screen}>
        <Text style={styles.errorTitle}>Property unavailable</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topRow}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <Ionicons name="chevron-back" size={23} color={colors.text} />
          </TouchableOpacity>
          <Text style={styles.eyebrow}>BOOK YOUR STAY</Text>
          <View style={styles.backButton} />
        </View>

        <Text style={styles.title}>A new place,{"\n"}a fresh start.</Text>
        <Text style={styles.subtitle}>Choose your move-in and move-out dates. Your stay total and advance update automatically.</Text>

        <GlassCard style={styles.propertyCard} contentStyle={styles.propertyContent}>
          <ListingImage listing={listing} style={styles.propertyImage} />
          <View style={styles.propertyCopy}>
            <Text style={styles.propertyTitle} numberOfLines={2}>{listing.title}</Text>
            <Text style={styles.propertyLocation}>{listing.district || listing.city || "Nepal"}</Text>
            <Text style={styles.rent}>{formatNpr(payment?.monthlyRent || listing.price)}<Text style={styles.perMonth}> / month</Text></Text>
          </View>
        </GlassCard>

        <Text style={styles.sectionTitle}>Choose your stay dates</Text>
        {[
          ["moveInDate", "Move-in date", "log-in-outline"],
          ["moveOutDate", "Move-out date", "log-out-outline"],
        ].map(([field, label, icon]) => renderDateControl(field, label, icon))}
        {payment ? (
          <Text style={styles.stayLength}>
            {payment.stayNights} night{payment.stayNights === 1 ? "" : "s"} · move-out day is not charged · maximum {MAX_STAY_NIGHTS} nights
          </Text>
        ) : (
          <Text style={styles.validationError}>
            {dateValidation.errors.moveOutDate ||
              dateValidation.errors.moveInDate ||
              "This property has no valid monthly rental price."}
          </Text>
        )}
        {activeDatePicker ? (
          <>
            <DateTimePicker
              value={dates[activeDatePicker]}
              mode="date"
              minimumDate={activeDatePicker === "moveInDate"
                ? startOfToday()
                : addDays(dates.moveInDate, 1)}
              maximumDate={activeDatePicker === "moveInDate"
                ? addDays(startOfToday(), MAX_ADVANCE_BOOKING_DAYS)
                : addDays(dates.moveInDate, MAX_STAY_NIGHTS)}
              display={Platform.OS === "ios" ? "spinner" : "default"}
              onChange={(event, date) => {
                if (Platform.OS === "android") setActiveDatePicker(null);
                if (event?.type !== "dismissed" && date) {
                  date.setHours(0, 0, 0, 0);
                  setDates((previous) => activeDatePicker === "moveInDate"
                    ? {
                        moveInDate: date,
                        moveOutDate: defaultCheckOutAfter(date, previous.moveOutDate),
                      }
                    : { ...previous, moveOutDate: date });
                }
              }}
            />
            {Platform.OS === "ios" ? (
              <TouchableOpacity style={styles.pickerDone} onPress={() => setActiveDatePicker(null)}>
                <Text style={styles.pickerDoneText}>Done</Text>
              </TouchableOpacity>
            ) : null}
          </>
        ) : null}

        <Text style={styles.sectionTitle}>Your stay estimate</Text>
        <GlassCard style={styles.paymentCard} contentStyle={styles.paymentContent}>
          {payment ? (
            <>
              <View style={styles.amountRow}>
                <Text style={styles.amountLabel}>Monthly rent</Text>
                <Text style={styles.amountValue}>{formatNpr(payment.monthlyRent)}</Text>
              </View>
              <View style={styles.amountRow}>
                <Text style={styles.amountLabel}>Nightly rate · 30-day monthly basis</Text>
                <Text style={styles.amountValue}>{formatNpr(payment.nightlyRent)}</Text>
              </View>
              <View style={styles.amountRow}>
                <Text style={styles.amountLabel}>Total · {payment.stayNights} night{payment.stayNights === 1 ? "" : "s"}</Text>
                <Text style={styles.amountValue}>{formatNpr(payment.totalRentalPrice)}</Text>
              </View>
              <View style={styles.advanceRow}>
                <View style={styles.advanceCopy}>
                  <Text style={styles.advanceLabel}>Advance payment · 25% of stay total</Text>
                  <Text style={styles.advanceHint}>Submit payment proof for verification</Text>
                </View>
                <Text style={styles.advanceValue}>{formatNpr(payment.advanceAmount)}</Text>
              </View>
              <View style={styles.amountRow}>
                <Text style={styles.amountLabel}>Remaining balance · 75%</Text>
                <Text style={styles.amountValue}>{formatNpr(payment.remainingBalance)}</Text>
              </View>
            </>
          ) : (
            <Text style={styles.errorTitle}>Select valid dates to calculate your stay price.</Text>
          )}
          <View style={styles.notice}>
            <Ionicons name="shield-checkmark-outline" size={18} color={colors.accentBlue} />
            <Text style={styles.noticeText}>Your request is not confirmed until the platform verifies your payment.</Text>
          </View>
        </GlassCard>

        <TouchableOpacity
          style={[styles.continueButton, (!payment || submitting) && styles.buttonDisabled]}
          onPress={handleCreateRequest}
          disabled={!payment || submitting}
          accessibilityRole="button"
        >
          {submitting ? <ActivityIndicator color="#fff" /> : (
            <>
              <Text style={styles.continueText}>Request these dates</Text>
              <Ionicons name="arrow-forward" size={18} color="#fff" />
            </>
          )}
        </TouchableOpacity>
        <Text style={styles.footerNote}>No payment is taken until you review the official payment instructions.</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 52, maxWidth: 720, width: "100%", alignSelf: "center" },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 26 },
  backButton: { width: 42, height: 42, alignItems: "center", justifyContent: "center", borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  eyebrow: { color: colors.accentBlue, fontSize: 10, fontWeight: "900", letterSpacing: 1.8 },
  title: { color: colors.text, fontSize: 34, lineHeight: 39, fontWeight: "800", letterSpacing: -1.1 },
  subtitle: { color: colors.textSecondary, fontSize: 14, lineHeight: 21, marginTop: 10, marginBottom: 24 },
  propertyCard: { marginBottom: 26 },
  propertyContent: { flexDirection: "row", gap: 14, alignItems: "center", padding: 12 },
  propertyImage: { width: 90, height: 90, borderRadius: 16, overflow: "hidden" },
  propertyCopy: { flex: 1 },
  propertyTitle: { color: colors.text, fontWeight: "800", fontSize: 16, lineHeight: 21 },
  propertyLocation: { color: colors.textSecondary, fontSize: 12, marginTop: 5 },
  rent: { color: colors.primary, fontWeight: "900", fontSize: 17, marginTop: 8 },
  perMonth: { color: colors.textMuted, fontSize: 11, fontWeight: "600" },
  sectionTitle: { color: colors.text, fontSize: 17, fontWeight: "800", marginBottom: 12 },
  dateButton: { flexDirection: "row", alignItems: "center", padding: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 20, marginBottom: 8, gap: 12 },
  dateIcon: { width: 42, height: 42, borderRadius: 15, backgroundColor: colors.primaryMuted, alignItems: "center", justifyContent: "center" },
  dateCopy: { flex: 1 },
  dateLabel: { color: colors.textMuted, fontSize: 11, fontWeight: "700" },
  dateValue: { color: colors.text, fontWeight: "700", fontSize: 14, marginTop: 4 },
  stayLength: { color: colors.textSecondary, fontSize: 12, marginTop: 3, marginBottom: 20 },
  validationError: { color: colors.danger, fontSize: 12, marginTop: 5, marginBottom: 20 },
  pickerDone: { alignSelf: "flex-end", paddingHorizontal: 16, paddingVertical: 8 },
  pickerDoneText: { color: colors.accentBlue, fontWeight: "800" },
  paymentCard: { marginBottom: 20 },
  paymentContent: { gap: 16 },
  amountRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  amountLabel: { color: colors.textSecondary, fontSize: 13 },
  amountValue: { color: colors.text, fontSize: 14, fontWeight: "800" },
  advanceRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "rgba(37,136,244,0.10)", borderRadius: 16, padding: 14, gap: 8 },
  advanceCopy: { flex: 1 },
  advanceLabel: { color: colors.accentBlue, fontWeight: "800", fontSize: 13 },
  advanceHint: { color: colors.textSecondary, fontSize: 11, marginTop: 4 },
  advanceValue: { color: colors.accentBlue, fontSize: 18, fontWeight: "900" },
  notice: { flexDirection: "row", alignItems: "flex-start", gap: 9, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 14 },
  noticeText: { flex: 1, color: colors.textSecondary, fontSize: 12, lineHeight: 18 },
  continueButton: { minHeight: 54, backgroundColor: colors.primary, borderRadius: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  continueText: { color: colors.onPrimary, fontSize: 15, fontWeight: "800" },
  buttonDisabled: { opacity: 0.6 },
  footerNote: { color: colors.textMuted, fontSize: 11, textAlign: "center", marginTop: 12, lineHeight: 16 },
  errorTitle: { color: colors.danger, padding: spacing.lg, fontWeight: "700" },
});
