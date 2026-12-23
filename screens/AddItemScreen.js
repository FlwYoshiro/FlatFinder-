import { useState, useEffect, useCallback } from "react";
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet,
  ActivityIndicator, KeyboardAvoidingView, Platform, Image,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { auth } from "../config/firebase";
import { createListing } from "../services/firestoreService";
import { getPlatformSettings } from "../services/platformSettingsService";
import { uploadListingImage } from "../services/imageUploadService";
import { predictListingPrice } from "../services/listingPriceService";
import { showAlert } from "../helpers/showAlert";
import { GradientHeader } from "../components/ui/GradientHeader";
import { DistrictPicker } from "../components/ui/DistrictPicker";
import { ChipRow } from "../components/ui/ChipRow";
import {
  LISTING_TYPES,
  FURNISHING_OPTIONS,
  CONDITION_OPTIONS,
  TYPE_BASE_SQFT,
} from "../config/propertyTypes";
import { colors, radius, spacing, typography, shadows } from "../theme";

export default function AddItemScreen({ navigation, route }) {
  const user = auth.currentUser;
  const listingOwner = route.params?.adminMode ? route.params?.listingOwner : null;
  const listingOwnerUid = listingOwner?.uid || user?.uid;
  const [image, setImage] = useState(null);
  const [title, setTitle] = useState("");
  const [district, setDistrict] = useState(null);
  const [address, setAddress] = useState("");
  const [type, setType] = useState("Flat");
  const [areaSqft, setAreaSqft] = useState("800");
  const [rooms, setRooms] = useState("2");
  const [furnishing, setFurnishing] = useState("Semi-Furnished");
  const [condition, setCondition] = useState("Good");
  const [amenities, setAmenities] = useState("wifi,parking,water,security");
  const [description, setDescription] = useState("");
  const [available, setAvailable] = useState("1");
  const [predictedPrice, setPredictedPrice] = useState(null);
  const [estimateSource, setEstimateSource] = useState(null);
  const [askingPrice, setAskingPrice] = useState("");
  const [predicting, setPredicting] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const runPrediction = useCallback(async () => {
    if (!district?.name || !type) return;
    setPredicting(true);
    try {
      const result = await predictListingPrice({
        type,
        district: district.name,
        areaSqft,
        rooms,
        furnishing,
        condition,
        amenities,
        latitude: district.lat,
        longitude: district.lng,
      });
      setPredictedPrice(result?.priceNpr ?? null);
      setEstimateSource(result?.source ?? null);
    } catch {
      setPredictedPrice(null);
      setEstimateSource(null);
    } finally {
      setPredicting(false);
    }
  }, [district, type, areaSqft, rooms, furnishing, condition, amenities]);

  useEffect(() => {
    setAreaSqft(String(TYPE_BASE_SQFT[type] ?? 800));
  }, [type]);

  useEffect(() => {
    const t = setTimeout(runPrediction, 400);
    return () => clearTimeout(t);
  }, [runPrediction]);

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      return showAlert("Permission required", "Allow photo library access.");
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.4,
      base64: true,
    });
    if (!result.canceled) {
      const asset = result.assets[0];
      if (asset.base64?.length > 999999) {
        return showAlert("Image too large", "Choose an image under 1 MB.");
      }
      setImage({ uri: asset.uri, base64: `data:image/jpeg;base64,${asset.base64}` });
    }
  };

  const handleSubmit = async () => {
    if (!title.trim()) return showAlert("Missing field", "Title is required.");
    if (title.trim().length > 160) return showAlert("Title too long", "Keep the title under 160 characters.");
    if (!district) return showAlert("Missing field", "Select a district from the list.");
    if (!type) return showAlert("Missing field", "Select property type.");
    if (!Number.isFinite(Number(areaSqft)) || Number(areaSqft) <= 0) {
      return showAlert("Invalid area", "Enter a property area greater than zero.");
    }
    if (!Number.isFinite(Number(rooms)) || Number(rooms) < 1 || Number(rooms) > 30) {
      return showAlert("Invalid rooms", "Enter between 1 and 30 rooms.");
    }
    const rent = Number(askingPrice);
    if (!Number.isFinite(rent) || rent <= 0 || rent > 10000000) {
      return showAlert("Invalid rent", "Enter the monthly rent you are asking for.");
    }

    setSubmitting(true);
    try {
      const platformSettings = await getPlatformSettings();
      if (!platformSettings.listingSubmissionsEnabled) {
        showAlert("Submissions paused", "The platform is not accepting new property listings right now.");
        return;
      }
      const imageUrl = image?.base64
        ? await uploadListingImage(image.base64, listingOwnerUid)
        : null;
      await createListing({
        image: imageUrl,
        imageUrl,
        title: title.trim(),
        price: rent,
        pricePredicted: false,
        estimatedRentNpr: predictedPrice,
        rentEstimateSource: estimateSource,
        moderationStatus: "pending",
        address: address.trim() || district.name,
        suburb: address.trim() || district.name,
        city: district.name,
        district: district.name,
        area_sqft: Number(areaSqft),
        areaSqft: Number(areaSqft),
        rooms: Number(rooms),
        available: Number(available) || 1,
        tag: amenities,
        amenities,
        type,
        propertyCategory: type.toLowerCase(),
        furnishing,
        condition,
        description: description.trim(),
        latitude: district.lat,
        longitude: district.lng,
        location_popularity: district.popularity,
        demand_index: 0.5 + district.popularity * 0.4,
        postedBy: listingOwnerUid ?? null,
      });
      showAlert(
        "Submitted for review",
        `Asking rent: Rs.${rent.toLocaleString()}/month. The listing will appear publicly after admin approval.`
      );
      if (route.params?.adminMode) {
        navigation.goBack();
      } else {
        navigation.navigate("Main", {
          screen: "Maps",
          params: { focusDistrictId: district.id },
        });
      }
    } catch (error) {
      showAlert("Post failed", error.message || "Failed to post listing.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <GradientHeader
          title="List your property"
          subtitle={listingOwner
            ? `Adding for ${listingOwner.displayName || listingOwner.email || "property owner"}`
            : "Add your home and estimate monthly rent"}
          onBack={() => navigation.goBack()}
        />

        <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
          {image ? (
            <Image source={{ uri: image.uri }} style={styles.imagePreview} />
          ) : (
            <>
              <Ionicons name="camera-outline" size={32} color={colors.textMuted} />
              <Text style={styles.imageHint}>Add photo</Text>
            </>
          )}
        </TouchableOpacity>

        <Text style={styles.label}>Title</Text>
        <TextInput style={styles.input} placeholder="e.g. Modern villa with garden" value={title} onChangeText={setTitle} />

        <Text style={styles.label}>District / destination</Text>
        <DistrictPicker value={district?.name} onChange={setDistrict} />

        <Text style={styles.label}>Street / area (optional)</Text>
        <TextInput style={styles.input} placeholder="e.g. Lakeside Road" value={address} onChangeText={setAddress} />

        <Text style={styles.label}>Your monthly asking rent (NPR)</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. 25000"
          value={askingPrice}
          onChangeText={(value) => setAskingPrice(value.replace(/\D/g, ""))}
          keyboardType="number-pad"
        />

        <Text style={styles.label}>Property type</Text>
        <ChipRow options={LISTING_TYPES} selected={type} onSelect={setType} />

        <View style={styles.row}>
          <View style={styles.half}>
            <Text style={styles.label}>Sq ft</Text>
            <TextInput
              style={styles.input}
              value={areaSqft}
              onChangeText={(v) => setAreaSqft(v.replace(/\D/g, ""))}
              keyboardType="number-pad"
            />
          </View>
          <View style={styles.half}>
            <Text style={styles.label}>Rooms</Text>
            <TextInput
              style={styles.input}
              value={rooms}
              onChangeText={(v) => setRooms(v.replace(/\D/g, ""))}
              keyboardType="number-pad"
            />
          </View>
        </View>

        <Text style={styles.label}>Condition</Text>
        <ChipRow options={CONDITION_OPTIONS} selected={condition} onSelect={setCondition} />

        <Text style={styles.label}>Furnishing</Text>
        <ChipRow options={FURNISHING_OPTIONS} selected={furnishing} onSelect={setFurnishing} />

        <Text style={styles.label}>Amenities (comma separated)</Text>
        <TextInput style={styles.input} value={amenities} onChangeText={setAmenities} />

        <Text style={styles.label}>Description</Text>
        <TextInput
          style={[styles.input, styles.textarea]}
          multiline
          value={description}
          onChangeText={setDescription}
          placeholder="Describe your property..."
        />

        <View style={[styles.priceBox, shadows.card]}>
          <Text style={styles.priceLabel}>Indicative monthly rent estimate</Text>
          {predicting ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <Text style={styles.priceValue}>
              {predictedPrice ? `Rs. ${predictedPrice.toLocaleString()} / month` : "Enter property details to estimate rent"}
            </Text>
          )}
          <Text style={styles.priceNote}>
            {type} · {areaSqft} sqft · {rooms} bed · {furnishing} · {condition} · {district?.name || "—"}
          </Text>
          <Text style={styles.priceNote}>
            Indicative formula estimate only; it is not a verified market valuation or sale price.
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.submitBtn, submitting && styles.submitDisabled]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitText}>Post listing</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 48 },
  heading: { ...typography.hero, color: colors.text },
  sub: { color: colors.textSecondary, marginBottom: spacing.lg, marginTop: 4 },
  label: { ...typography.label, color: colors.textMuted, marginTop: 12, marginBottom: 6 },
  input: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    fontSize: 15,
    color: colors.text,
  },
  textarea: { height: 100, textAlignVertical: "top" },
  row: { flexDirection: "row", gap: 12 },
  half: { flex: 1 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, fontWeight: "600", color: colors.text },
  chipTextActive: { color: colors.onPrimary },
  imagePicker: {
    height: 160,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: "dashed",
  },
  imagePreview: { width: "100%", height: "100%", borderRadius: radius.lg },
  imageHint: { marginTop: 8, color: colors.textMuted },
  priceBox: {
    backgroundColor: colors.primaryMuted,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginTop: spacing.lg,
    borderWidth: 1,
    borderColor: colors.primaryLight,
  },
  priceLabel: { fontSize: 12, fontWeight: "700", color: colors.text },
  priceValue: { fontSize: 26, fontWeight: "800", color: colors.primary, marginVertical: 8 },
  priceNote: { fontSize: 12, color: colors.textSecondary },
  submitBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    padding: 16,
    alignItems: "center",
    marginTop: spacing.lg,
  },
  submitDisabled: { opacity: 0.5 },
  submitText: { color: colors.onPrimary, fontWeight: "800", fontSize: 16 },
});
