import { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  KeyboardAvoidingView,
  ScrollView,
  Modal,
  Platform,
  StatusBar,
  StyleSheet,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { updateProfile } from "firebase/auth";
import { auth } from "../config/firebase";
import { deleteUserAccount } from "../services/authService";
import { updateUserProfile } from "../services/firestoreService";
import { GradientHeader } from "../components/ui/GradientHeader";
import { Input } from "../components/Input";
import { Button } from "../components/Button";
import { showAlert } from "../helpers/showAlert";
import { colors, spacing } from "../theme";

export default function EditProfileScreen({ navigation }) {
  const user = auth.currentUser;

  const [name, setName] = useState(user?.displayName || "");
  const [nameError, setNameError] = useState("");
  const [saveLoading, setSaveLoading] = useState(false);

  // Delete modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [confirmEmailError, setConfirmEmailError] = useState("");
  const [confirmPasswordError, setConfirmPasswordError] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);

  const handleSave = async () => {
    if (!user) {
      return showAlert("Not signed in", "Please sign in to update your profile.");
    }
    if (!name.trim()) {
      setNameError("Full name is required");
      return;
    }
    setNameError("");
    setSaveLoading(true);
    try {
      await updateProfile(user, { displayName: name.trim() });
      await updateUserProfile(user.uid, { displayName: name.trim() });
      showAlert("Saved", "Your profile has been updated.");
      navigation.goBack();
    } catch {
      showAlert("Error", "Could not update profile. Please try again.");
    } finally {
      setSaveLoading(false);
    }
  };

  const openDeleteModal = () => {
    setConfirmEmail("");
    setConfirmPassword("");
    setConfirmEmailError("");
    setConfirmPasswordError("");
    setModalVisible(true);
  };

  const handleConfirmDelete = async () => {
    let valid = true;

    if (!confirmEmail.trim()) {
      setConfirmEmailError("Email is required");
      valid = false;
    } else if (confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()) {
      setConfirmEmailError("Email does not match your account");
      valid = false;
    } else {
      setConfirmEmailError("");
    }

    if (!confirmPassword) {
      setConfirmPasswordError("Password is required");
      valid = false;
    } else {
      setConfirmPasswordError("");
    }

    if (!valid) return;

    setDeleteLoading(true);
    try {
      await deleteUserAccount(confirmPassword);
      // onAuthStateChanged in App.js redirects to Login automatically
    } catch (error) {
      setDeleteLoading(false);
      if (
        error.code === "auth/wrong-password" ||
        error.code === "auth/invalid-credential"
      ) {
        setConfirmPasswordError("Incorrect password");
      } else {
        setModalVisible(false);
        showAlert("Error", "Could not delete account. Please try again.");
      }
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <StatusBar barStyle="light-content" />

      <GradientHeader
        title="Edit profile"
        subtitle={user?.email}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Avatar */}
        <View style={styles.avatarContainer}>
          <View style={styles.avatar}>
            <Ionicons name="person" size={40} color={colors.text} />
          </View>
        </View>

        {/* Form */}
        <View style={styles.form}>
          <Input
            label="Full Name"
            placeholder="Jane Doe"
            value={name}
            onChangeText={(v) => {
              setName(v);
              if (nameError) setNameError("");
            }}
            error={nameError}
            autoCapitalize="words"
          />
          <Input
            label="Email"
            value={user?.email || ""}
            editable={false}
            selectTextOnFocus={false}
          />
          <Button
            title="Save Changes"
            onPress={handleSave}
            loading={saveLoading}
          />
        </View>

        {/* Danger zone */}
        <View style={styles.dangerSection}>
          <Text style={styles.dangerLabel}>Danger Zone</Text>
          <View style={styles.dangerBox}>
            <View style={styles.dangerInfo}>
              <Text style={styles.dangerTitle}>Delete Account</Text>
              <Text style={styles.dangerSubtitle}>
                Permanently remove your account and all data.
              </Text>
            </View>
            <TouchableOpacity
              style={styles.deleteBtn}
              onPress={openDeleteModal}
              activeOpacity={0.7}
            >
              <Text style={styles.deleteBtnText}>Delete</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Delete confirmation modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => !deleteLoading && setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Delete Account</Text>
              <TouchableOpacity
                onPress={() => !deleteLoading && setModalVisible(false)}
              >
                <Ionicons name="close" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalBody}>
              This cannot be undone. Enter your email and password to confirm.
            </Text>

            <View style={styles.modalForm}>
              <Input
                label="Your Email"
                placeholder={user?.email}
                value={confirmEmail}
                onChangeText={(v) => {
                  setConfirmEmail(v);
                  if (confirmEmailError) setConfirmEmailError("");
                }}
                error={confirmEmailError}
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <Input
                label="Password"
                placeholder="••••••••"
                value={confirmPassword}
                onChangeText={(v) => {
                  setConfirmPassword(v);
                  if (confirmPasswordError) setConfirmPasswordError("");
                }}
                error={confirmPasswordError}
                secureTextEntry
              />
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setModalVisible(false)}
                disabled={deleteLoading}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.confirmDeleteBtn,
                  deleteLoading && styles.disabledBtn,
                ]}
                onPress={handleConfirmDelete}
                disabled={deleteLoading}
                activeOpacity={0.7}
              >
                <Text style={styles.confirmDeleteBtnText}>
                  {deleteLoading ? "Deleting…" : "Delete Account"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  navbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 56,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  navBtn: {
    width: 36,
  },
  navTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
    letterSpacing: -0.3,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 48,
    paddingTop: spacing.md,
  },
  avatarContainer: {
    alignItems: "center",
    paddingVertical: 24,
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  form: {
    rowGap: 4,
    marginBottom: 40,
  },
  dangerSection: {
    marginTop: 8,
  },
  dangerLabel: {
    fontSize: 11,
    color: colors.textMuted,
    letterSpacing: 2,
    textTransform: "uppercase",
    marginBottom: 8,
  },
  dangerBox: {
    borderWidth: 1,
    borderColor: `${colors.danger}55`,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dangerInfo: {
    flex: 1,
    paddingRight: 12,
  },
  dangerTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.danger,
  },
  dangerSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  deleteBtn: {
    borderWidth: 1,
    borderColor: colors.danger,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  deleteBtnText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.danger,
    letterSpacing: 0.5,
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  modalBox: {
    backgroundColor: colors.surface,
    padding: 24,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: colors.text,
    letterSpacing: -0.5,
  },
  modalBody: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 20,
    lineHeight: 18,
  },
  modalForm: {
    rowGap: 4,
    marginBottom: 20,
  },
  modalActions: {
    flexDirection: "row",
    gap: 12,
  },
  cancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 14,
    alignItems: "center",
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
  },
  confirmDeleteBtn: {
    flex: 1,
    backgroundColor: colors.danger,
    paddingVertical: 14,
    alignItems: "center",
  },
  confirmDeleteBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.onPrimary,
  },
  disabledBtn: {
    opacity: 0.6,
  },
});
