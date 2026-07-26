import { useMemo } from "react";
import { View, Text, TextInput, TouchableOpacity, Image, StyleSheet } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, typography } from "../../theme";
import { showAlert } from "../../helpers/showAlert";

const PAYMENT_METHOD_TYPES = ["eSewa / Phone", "Bank Account", "QR Code"];

function PaymentMethodRow({ method, index, onChange }) {
  const pickQrImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      showAlert("Permission required", "Allow photo library access to upload a QR code.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.4,
      base64: true,
    });

    if (!result.canceled) {
      const asset = result.assets[0];
      if (asset.base64?.length > 900000) {
        showAlert("Image too large", "Choose an image under 1 MB.");
        return;
      }
      onChange(index, { ...method, qrImage: { uri: asset.uri, base64: `data:image/jpeg;base64,${asset.base64}` } });
    }
  };

  const placeholder = useMemo(() => {
    switch (method.type) {
      case "eSewa ID":
        return "e.g. 9841xxxxxx";
      case "Phone Number":
        return "e.g. 9800000000";
      case "Bank Account":
        return "e.g. Account name / number";
      case "Other":
        return "e.g. PayPal, cash, etc.";
      default:
        return "Enter payment details";
    }
  }, [method.type]);

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>Payment method</Text>
      </View>

      <View style={styles.typeRow}>
        {PAYMENT_METHOD_TYPES.map((option) => {
          const selected = method.type === option;
          return (
            <TouchableOpacity
              key={option}
              style={[styles.typeChip, selected && styles.typeChipActive]}
              onPress={() => onChange(index, { ...method, type: option, value: "", qrImage: null })}
            >
              <Text style={[styles.typeChipText, selected && styles.typeChipTextActive]}>{option}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {method.type === "QR Code" ? (
        <>
          <TouchableOpacity style={styles.imagePicker} onPress={pickQrImage}>
            {method.qrImage?.uri ? (
              <Image source={{ uri: method.qrImage.uri }} style={styles.imagePreview} />
            ) : (
              <>
                <Ionicons name="qr-code-outline" size={28} color={colors.textMuted} />
                <Text style={styles.imageHint}>Upload QR image</Text>
              </>
            )}
          </TouchableOpacity>
          <TextInput
            style={styles.input}
            placeholder="Optional note for the QR code"
            value={method.value}
            onChangeText={(value) => onChange(index, { ...method, value })}
          />
        </>
      ) : (
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          value={method.value}
          onChangeText={(value) => onChange(index, { ...method, value })}
        />
      )}
    </View>
  );
}

export default function PaymentMethodEditor({ paymentMethods, onChange }) {
  const updateMethod = (index, updatedMethod) => {
    const next = Array.isArray(paymentMethods) ? [...paymentMethods] : [];
    next[index] = updatedMethod;
    onChange(next.slice(0, 1));
  };

  const first = Array.isArray(paymentMethods) && paymentMethods.length > 0
    ? paymentMethods[0]
    : { type: "eSewa / Phone", value: "", qrImage: null };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Seller payment method</Text>
      <Text style={styles.help}>Choose one: eSewa/Phone, Bank account, or QR code.</Text>
      <PaymentMethodRow
        key={`${first.type}-0`}
        method={first}
        index={0}
        onChange={updateMethod}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginTop: spacing.md },
  label: { ...typography.label, color: colors.textMuted, marginBottom: 4 },
  help: { color: colors.textSecondary, fontSize: 12, marginBottom: spacing.sm },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.sm },
  cardTitle: { fontSize: 13, fontWeight: "700", color: colors.text },
  typeRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: spacing.sm },
  typeChip: {
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginRight: 6,
    marginBottom: 6,
  },
  typeChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  typeChipText: { fontSize: 11, fontWeight: "700", color: colors.textMuted },
  typeChipTextActive: { color: "#fff" },
  input: {
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    fontSize: 14,
    color: colors.text,
  },
  imagePicker: {
    height: 120,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
    backgroundColor: colors.background,
  },
  imagePreview: { width: "100%", height: "100%", borderRadius: radius.md },
  imageHint: { marginTop: 6, color: colors.textMuted, fontSize: 12 },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  addBtnText: { marginLeft: 6, color: colors.primary, fontWeight: "700" },
});
