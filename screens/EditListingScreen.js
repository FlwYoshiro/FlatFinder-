import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Image,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { updateListing } from "../services/firestoreService";
import { showAlert } from "../helpers/showAlert";
import { LISTING_TYPES } from "../config/propertyTypes";
import { buildDefaultPaymentMethods, sanitizePaymentMethods } from "../helpers/listingDefaults";

function SectionLabel({ label }) {
  return <Text style={styles.label}>{label}</Text>;
}

function Field({ label, children }) {
  return (
    <View style={styles.fieldGroup}>
      <SectionLabel label={label} />
      {children}
    </View>
  );
}

function OptionSelector({ options, selected, onSelect }) {
  return (
    <View style={styles.optionRow}>
      {options.map((opt) => {
        const isSelected = selected === opt;
        return (
          <TouchableOpacity
            key={opt}
            onPress={() => onSelect(opt)}
            style={[styles.optionBtn, isSelected && styles.optionBtnActive]}
          >
            <Text style={[styles.optionText, isSelected && styles.optionTextActive]}>
              {opt}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export default function EditListingScreen({ navigation, route }) {
  const listing = route.params?.listing;
  const existingImage = listing?.image ?? null;
  const [image, setImage] = useState(null); // { uri, base64 } when newly picked

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      return showAlert("Permission required", "Allow access to your photo library to upload an image.");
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
      if (asset.base64?.length > 700000) {
        return showAlert("Image too large", "Please choose a smaller image (under 1 MB).");
      }
      setImage({ uri: asset.uri, base64: `data:image/jpeg;base64,${asset.base64}` });
    }
  };
  const [title, setTitle] = useState(listing?.title ?? "");
  const [price, setPrice] = useState(listing?.price?.toString() ?? "");
  const [address, setAddress] = useState(listing?.address ?? listing?.suburb ?? "");
  const [city, setCity] = useState(listing?.city ?? "");
  const [rooms, setRooms] = useState(listing?.rooms?.toString() ?? "");
  const [available, setAvailable] = useState(listing?.available?.toString() ?? "");
  const [tag, setTag] = useState(listing?.tag ?? "");
  const [type, setType] = useState(listing?.type ?? "");
  const [description, setDescription] = useState(listing?.description ?? "");
  const [latitude, setLatitude] = useState(listing?.latitude?.toString() ?? "");
  const [longitude, setLongitude] = useState(listing?.longitude?.toString() ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [paymentMethods, setPaymentMethods] = useState(listing?.paymentMethods ?? buildDefaultPaymentMethods());

  if (!listing?.id) {
    return (
      <View style={[styles.screen, { justifyContent: "center", alignItems: "center" }]}>
        <Text style={styles.heading}>Listing not found</Text>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginTop: 16 }}>
          <Text style={styles.submitText}>GO BACK</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleSave = async () => {
    if (!title.trim()) return showAlert("Missing field", "Title is required.");
    if (!price.trim() || isNaN(Number(price)))
      return showAlert("Invalid field", "Enter a valid price.");
    if (!address.trim()) return showAlert("Missing field", "Address is required.");
    if (!city.trim()) return showAlert("Missing field", "City is required.");
    if (!rooms.trim() || isNaN(Number(rooms)))
      return showAlert("Invalid field", "Enter a valid number of rooms.");
    if (!type) return showAlert("Missing field", "Select a listing type.");
    const sanitizedPaymentMethods = sanitizePaymentMethods(paymentMethods);
    if (!sanitizedPaymentMethods.length) return showAlert("Missing payment method", "Add at least one payment method before saving.");

    setSubmitting(true);
    try {
      await updateListing(listing.id, {
        image: image?.base64 ?? existingImage,
        title: title.trim(),
        price: Number(price),
        address: address.trim(),
        suburb: address.trim(),
        city: city.trim(),
        rooms: Number(rooms),
        available: Number(available) || 0,
        tag: tag.trim() || null,
        type,
        paymentMethods: sanitizedPaymentMethods,
        description: description.trim(),
        latitude: latitude.trim() ? parseFloat(latitude) : null,
        longitude: longitude.trim() ? parseFloat(longitude) : null,
      });
      showAlert("Saved!", "Your listing has been updated.");
      navigation.goBack();
    } catch {
      showAlert("Error", "Failed to update listing. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color="#000" />
          </TouchableOpacity>
          <Text style={styles.heading}>Edit Listing</Text>
        </View>

        <Field label="IMAGE">
          <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
            {image?.uri || existingImage ? (
              <Image
                source={{ uri: image?.uri ?? existingImage }}
                style={styles.imagePreview}
              />
            ) : (
              <Text style={styles.imagePickerText}>TAP TO SELECT IMAGE</Text>
            )}
          </TouchableOpacity>
        </Field>

        <Field label="TITLE">
          <TextInput
            style={styles.input}
            placeholder="e.g. Sunny room in Mt Eden"
            placeholderTextColor="#a1a1aa"
            value={title}
            onChangeText={setTitle}
          />
        </Field>

        <View style={styles.row}>
          <View style={[styles.fieldGroup, { flex: 1, marginRight: 8 }]}>
            <SectionLabel label="PRICE / WK (Rs.)" />
            <TextInput
              style={styles.input}
              placeholder="0"
              placeholderTextColor="#a1a1aa"
              value={price}
              onChangeText={(v) => setPrice(v.replace(/[^0-9.]/g, "").replace(/^(\d*\.?\d*).*$/, "$1"))}
              keyboardType="decimal-pad"
            />
          </View>
          <View style={[styles.fieldGroup, { flex: 1 }]}>
            <SectionLabel label="ROOMS" />
            <TextInput
              style={styles.input}
              placeholder="0"
              placeholderTextColor="#a1a1aa"
              value={rooms}
              onChangeText={(v) => setRooms(v.replace(/[^0-9]/g, ""))}
              keyboardType="number-pad"
            />
          </View>
        </View>

        <View style={styles.row}>
          <View style={[styles.fieldGroup, { flex: 1, marginRight: 8 }]}>
            <SectionLabel label="ADDRESS" />
            <TextInput
              style={styles.input}
              placeholder="e.g. Baneshwor"
              placeholderTextColor="#a1a1aa"
              value={address}
              onChangeText={setAddress}
            />
          </View>
          <View style={[styles.fieldGroup, { flex: 1 }]}>
            <SectionLabel label="CITY" />
            <TextInput
              style={styles.input}
              placeholder="e.g. Kathmandu"
              placeholderTextColor="#a1a1aa"
              value={city}
              onChangeText={setCity}
            />
          </View>
        </View>


        <Field label="AVAILABLE ROOMS">
          <TextInput
            style={styles.input}
            placeholder="0"
            placeholderTextColor="#a1a1aa"
            value={available}
            onChangeText={(v) => setAvailable(v.replace(/[^0-9]/g, ""))}
            keyboardType="number-pad"
          />
        </Field>

        <View style={styles.row}>
          <View style={[styles.fieldGroup, { flex: 1, marginRight: 8 }]}>
            <SectionLabel label="LATITUDE" />
            <TextInput
              style={styles.input}
              placeholder="e.g. -36.8485"
              placeholderTextColor="#a1a1aa"
              value={latitude}
              onChangeText={(v) => setLatitude(v.replace(/[^0-9.\-]/g, ""))}
              keyboardType="decimal-pad"
            />
          </View>
          <View style={[styles.fieldGroup, { flex: 1 }]}>
            <SectionLabel label="LONGITUDE" />
            <TextInput
              style={styles.input}
              placeholder="e.g. 174.7633"
              placeholderTextColor="#a1a1aa"
              value={longitude}
              onChangeText={(v) => setLongitude(v.replace(/[^0-9.\-]/g, ""))}
              keyboardType="decimal-pad"
            />
          </View>
        </View>

        <Field label="TYPE">
          <OptionSelector options={LISTING_TYPES} selected={type} onSelect={setType} />
        </Field>

        <Field label="TAG">
          <TextInput
            style={styles.input}
            placeholder="e.g. Bills Incl., Furnished, Pet Friendly"
            placeholderTextColor="#a1a1aa"
            value={tag}
            onChangeText={setTag}
          />
        </Field>

        <Field label="DESCRIPTION">
          <TextInput
            style={[styles.input, styles.textarea]}
            placeholder="Describe the listing..."
            placeholderTextColor="#a1a1aa"
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
        </Field>

        <PaymentMethodEditor paymentMethods={paymentMethods} onChange={setPaymentMethods} />

        <TouchableOpacity
          style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
          onPress={handleSave}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#ffffff" size="small" />
          ) : (
            <Text style={styles.submitText}>SAVE CHANGES</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 56,
    paddingBottom: 40,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 28,
  },
  backBtn: {
    padding: 2,
  },
  heading: {
    fontSize: 24,
    fontWeight: "900",
    letterSpacing: -1,
    color: "#000000",
  },
  fieldGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 2,
    color: "#a1a1aa",
    marginBottom: 6,
    textTransform: "uppercase",
  },
  input: {
    borderWidth: 1,
    borderColor: "#e4e4e7",
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#000000",
    backgroundColor: "#ffffff",
  },
  textarea: {
    height: 100,
    paddingTop: 10,
  },
  row: {
    flexDirection: "row",
  },
  optionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  optionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "#000000",
    backgroundColor: "#ffffff",
  },
  optionBtnActive: {
    backgroundColor: "#000000",
  },
  optionText: {
    fontSize: 12,
    fontWeight: "500",
    letterSpacing: 1,
    color: "#000000",
    textTransform: "uppercase",
  },
  optionTextActive: {
    color: "#ffffff",
  },
  submitBtn: {
    backgroundColor: "#000000",
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 8,
  },
  submitBtnDisabled: {
    opacity: 0.5,
  },
  imagePicker: {
    borderWidth: 1,
    borderColor: "#e4e4e7",
    height: 160,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f4f4f5",
    overflow: "hidden",
  },
  imagePreview: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  imagePickerText: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 2,
    color: "#a1a1aa",
  },
  submitText: {
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 2,
    color: "#ffffff",
    textTransform: "uppercase",
  },
});
