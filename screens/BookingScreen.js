import { useState, useEffect, useMemo } from "react";
import {
  View, Text, ScrollView, StyleSheet,
} from "react-native";
import { GradientHeader } from "../components/ui/GradientHeader";
import { BookingDateFields } from "../components/ui/BookingDateFields";
import { PriceOfferSlider } from "../components/ui/PriceOfferSlider";
import { Button } from "../components/Button";
import { colors, spacing, radius, typography, shadows } from "../theme";
import { getBookingQuote } from "../services/mlApiService";
import { createBooking, hasBookingConflict } from "../services/bookingService";
import { auth } from "../config/firebase";
import { showAlert } from "../helpers/showAlert";
import { normalizeListingType } from "../config/propertyTypes";
import {
  validateBookingDates,
  daysBetween,
  toISODateString,
  formatDisplayDate,
  formatDisplayTime,
  mergeCheckInDateAndTime,
} from "../helpers/bookingDates";

export default function BookingScreen({ route, navigation }) {
  const listing = route.params?.listing;
  const [checkIn, setCheckIn] = useState(null);
  const [checkOut, setCheckOut] = useState(null);
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(false);
  const [booking, setBooking] = useState(false);

  const listedPrice = Number(listing?.price) || 15000;
  const minOffer = Math.round(listedPrice * 0.7);
  const maxOffer = Math.round(listedPrice * 1.25);
  const [offerPrice, setOfferPrice] = useState(listedPrice);

  const dateValidation = useMemo(
    () => validateBookingDates(checkIn, checkOut),
    [checkIn, checkOut]
  );

  const isVilla = normalizeListingType(listing?.type) === "Villa";

  useEffect(() => {
    setOfferPrice(listedPrice);
  }, [listedPrice]);

  useEffect(() => {
    if (!listing || !dateValidation.valid) {
      setQuote(null);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const q = await getBookingQuote(
          offerPrice,
          toISODateString(checkIn),
          toISODateString(checkOut),
          {
            demandIndex: listing.demand_index ?? 0.6,
            bookingFrequency: listing.booking_frequency ?? 0.4,
            locationPopularity: listing.location_popularity ?? 0.7,
            availability: listing.availability ?? 0.5,
          }
        );
        if (!cancelled) setQuote(q);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [
    checkIn,
    checkOut,
    listing?.id,
    listing?.demand_index,
    listing?.booking_frequency,
    listing?.location_popularity,
    listing?.availability,
    offerPrice,
    dateValidation.valid,
  ]);

  const handleDatesChange = ({ checkIn: ci, checkOut: co }) => {
    setCheckIn(ci ? mergeCheckInDateAndTime(ci, ci) : null);
    setCheckOut(co);
  };

  const handleConfirm = async () => {
    const v = validateBookingDates(checkIn, checkOut);
    if (!v.valid) {
      const msg = v.errors.checkIn || v.errors.checkOut || "Please fix your dates.";
      return showAlert("Invalid dates", msg);
    }

    const uid = auth.currentUser?.uid;
    if (!uid) return showAlert("Sign in", "Please sign in to book.");
    if (!listing?.postedBy) return showAlert("Unavailable", "This listing is missing seller details.");
    setBooking(true);
    try {
      const conflict = await hasBookingConflict(listing.id, checkIn.toISOString(), checkOut.toISOString());
      if (conflict) {
        return showAlert(
          "Unavailable",
          "Selected dates overlap with an existing booking. Please choose another stay period."
        );
      }
      const nights = daysBetween(checkIn, checkOut);
      const nightlyRate = quote?.daily_rate ?? quote?.dailyRate ?? Math.round((listedPrice || offerPrice) / 30);
      const total = nights > 0 ? nightlyRate * nights : offerPrice;
      const bookingId = await createBooking({
        listingId: listing.id,
        buyerName: auth.currentUser?.displayName || auth.currentUser?.email || "Buyer",
        sellerName: listing.postedByEmail || listing.postedBy || "Seller",
        listingTitle: listing.title,
        listingType: listing.type,
        buyerId: uid,
        sellerId: listing.postedBy,
        startDate: checkIn.toISOString(),
        endDate: checkOut.toISOString(),
        checkInDate: checkIn.toISOString(),
        checkOutDate: checkOut.toISOString(),
        checkInTime: checkIn.toISOString(),
        checkInTimeLabel: formatDisplayTime(checkIn),
        checkOutTime: checkOut.toISOString(),
        checkOutTimeLabel: formatDisplayTime(checkOut),
        nights,
        listedPrice,
        offeredPrice: offerPrice,
        totalCost: total,
        dailyRate: nightlyRate,
        multiplier: quote?.multiplier,
        status: "pending_verification",
        paymentMethods: Array.isArray(listing.paymentMethods) ? listing.paymentMethods : [],
      });

      navigation.navigate("Payment", {
        listing,
        bookingId,
        bookingMeta: {
          listingId: listing.id,
          listingTitle: listing.title,
          listingType: listing.type,
          buyerId: uid,
          sellerId: listing.postedBy,
          startDate: checkIn.toISOString(),
          endDate: checkOut.toISOString(),
          checkInDate: checkIn.toISOString(),
          checkOutDate: checkOut.toISOString(),
          checkInTime: checkIn.toISOString(),
          checkInTimeLabel: formatDisplayTime(checkIn),
          checkOutTime: checkOut.toISOString(),
          checkOutTimeLabel: formatDisplayTime(checkOut),
          nights,
          listedPrice,
          offeredPrice: offerPrice,
          totalCost: total,
          dailyRate: nightlyRate,
          multiplier: quote?.multiplier,
          status: "pending_verification",
          paymentMethods: Array.isArray(listing.paymentMethods) ? listing.paymentMethods : [],
        },
      });
    } catch {
      showAlert("Error", "Could not start payment.");
    } finally {
      setBooking(false);
    }
  };

  const total = dateValidation.valid
    ? (quote?.total_cost_npr ?? quote?.totalCostNpr ?? "—")
    : "—";

  const nights = dateValidation.nights;
  const nightly = quote?.daily_rate ?? quote?.dailyRate ?? null;
  const totalDisplay =
    typeof total === "number" ? total.toLocaleString() : String(total ?? "—");

  if (!listing) {
    return (
      <View style={styles.screen}>
        <GradientHeader title="Booking" onBack={() => navigation.goBack()} />
        <Text style={[styles.muted, { padding: spacing.lg }]}>Listing not found.</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <GradientHeader
        title="Book stay"
        subtitle={`${listing.title} · Nepal 2020–2026 pricing`}
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.listingMeta}>{listing.district || listing.city} · {listing.type}</Text>

        <View style={[styles.card, shadows.card]}>
          <Text style={styles.cardHeading}>Stay dates</Text>
          <BookingDateFields
            checkIn={checkIn}
            checkOut={checkOut}
            onChange={handleDatesChange}
          />
        </View>

        <View style={[styles.card, shadows.card]}>
          <PriceOfferSlider
            min={minOffer}
            max={maxOffer}
            value={offerPrice}
            onChange={setOfferPrice}
            suggested={listedPrice}
            label={
              isVilla || normalizeListingType(listing.type) === "House"
                ? "Your monthly offer — villa / house"
                : "Your monthly offer (Rs.)"
            }
          />
        </View>

        <View style={[styles.card, shadows.card]}>
          <Text style={styles.sectionTitle}>Total for stay</Text>
          {!dateValidation.valid ? (
            <Text style={styles.muted}>Select check-in and check-out dates to see pricing.</Text>
          ) : loading ? (
            <Text style={styles.muted}>Calculating…</Text>
          ) : (
            <>
              <Row label="Nights" value={String(nights)} />
              <Row label="Check-in" value={`${formatDisplayDate(checkIn)} · ${formatDisplayTime(checkIn)}`} />
              <Row label="Check-out" value={`${formatDisplayDate(checkOut)} · ${formatDisplayTime(checkOut)}`} />
              <Row label="Listed rent (mo)" value={`Rs. ${listedPrice.toLocaleString()}`} />
              <Row label="Your offer (mo)" value={`Rs. ${offerPrice.toLocaleString()}`} />
              {nightly != null && (
                <Row label="Nightly rate" value={`Rs. ${Number(nightly).toLocaleString()}`} />
              )}
              <Row label="Stay total" value={`Rs. ${totalDisplay}`} />
            </>
          )}
        </View>

        <View style={styles.footerBar}>
          <View>
            <Text style={styles.footerLabel}>Total</Text>
            <Text style={styles.footerPrice}>
              {dateValidation.valid
                ? `${nights} night${nights > 1 ? "s" : ""} · Rs. ${totalDisplay}`
                : "Select dates"}
            </Text>
          </View>
          <Button
            title="Pay"
            onPress={handleConfirm}
            loading={booking}
            disabled={!dateValidation.valid}
            buttonStyle={styles.bookBtn}
          />
        </View>
      </ScrollView>
    </View>
  );
}

function Row({ label, value }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 120, paddingTop: spacing.sm },
  listingMeta: { color: colors.textSecondary, marginBottom: spacing.md, fontWeight: "600" },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.md },
  cardHeading: { ...typography.h3, color: colors.text, marginBottom: spacing.sm },
  sectionTitle: { ...typography.h3, marginBottom: 12 },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6 },
  rowLabel: { color: colors.textSecondary },
  rowValue: { fontWeight: "700", color: colors.text },
  muted: { color: colors.textMuted },
  footerBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surface,
    padding: spacing.lg,
    paddingBottom: 28,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footerLabel: { fontSize: 12, color: colors.textMuted },
  footerPrice: { fontSize: 22, fontWeight: "800", color: colors.text },
  bookBtn: { flex: 1, marginLeft: 16, maxWidth: 200 },
});
