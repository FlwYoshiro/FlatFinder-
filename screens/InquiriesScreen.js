import { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { auth } from "../config/firebase";
import {
  subscribeToMyInquiries,
  replyToInquiry,
  markInquiryRead,
} from "../services/inquiryService";
import { GradientHeader } from "../components/ui/GradientHeader";
import { colors, radius, spacing, typography, shadows } from "../theme";
import { showAlert } from "../helpers/showAlert";

export default function InquiriesScreen({ navigation }) {
  const uid = auth.currentUser?.uid;
  const [inquiries, setInquiries] = useState([]);
  const [replyingTo, setReplyingTo] = useState(null);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!uid) return;
    return subscribeToMyInquiries(uid, setInquiries);
  }, [uid]);

  const openThread = async (item) => {
    if (item.status === "new") {
      try {
        await markInquiryRead(item.id);
      } catch (error) {
        showAlert("Could not update message", error.message || "Please try again.");
      }
    }
  };

  const sendReply = async () => {
    if (!replyingTo || !reply.trim()) return;
    setSending(true);
    try {
      await replyToInquiry(replyingTo.id, reply);
      setReply("");
      setReplyingTo(null);
    } catch (error) {
      showAlert("Reply failed", error.message || "Could not send your reply.");
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.screen}>
      <GradientHeader
        title="Messages"
        subtitle="Your conversations"
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
      />
      <FlatList
        data={inquiries}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="chatbubbles-outline" size={36} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No messages yet</Text>
            <Text style={styles.emptyText}>Contact a property owner or respond to inquiries about your listings.</Text>
          </View>
        }
        renderItem={({ item }) => {
          const isOwnerView = item.ownerId === uid;
          return (
            <View style={[styles.card, shadows.card]}>
              <TouchableOpacity onPress={() => openThread(item)} activeOpacity={0.8}>
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{item.listingTitle || "Property inquiry"}</Text>
                    <Text style={styles.meta}>
                      {isOwnerView ? item.tenantName || item.tenantEmail : "Property owner"}
                    </Text>
                  </View>
                  <View style={[styles.status, item.status === "new" && styles.statusNew]}>
                    <Text style={styles.statusText}>{item.status}</Text>
                  </View>
                </View>
                <Text style={styles.message}>{item.message}</Text>
                {item.reply ? (
                  <View style={styles.replyBubble}>
                    <Text style={styles.replyLabel}>Owner reply</Text>
                    <Text style={styles.replyText}>{item.reply}</Text>
                  </View>
                ) : null}
              </TouchableOpacity>

              {isOwnerView && item.status !== "replied" ? (
                replyingTo?.id === item.id ? (
                  <View style={styles.replyForm}>
                    <TextInput
                      style={styles.replyInput}
                      value={reply}
                      onChangeText={setReply}
                      placeholder="Write a reply..."
                      multiline
                    />
                    <TouchableOpacity
                      style={styles.sendBtn}
                      onPress={sendReply}
                      disabled={sending}
                    >
                      {sending ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <Text style={styles.sendText}>Send</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.replyBtn}
                    onPress={() => setReplyingTo(item)}
                  >
                    <Text style={styles.replyBtnText}>Reply</Text>
                  </TouchableOpacity>
                )
              ) : null}
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { padding: spacing.lg, paddingBottom: 40 },
  empty: { alignItems: "center", marginTop: 80, paddingHorizontal: 32 },
  emptyTitle: { ...typography.h3, color: colors.text, marginTop: 12 },
  emptyText: { color: colors.textSecondary, textAlign: "center", marginTop: 6 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  cardHeader: { flexDirection: "row", alignItems: "flex-start" },
  title: { ...typography.h3, color: colors.text },
  meta: { color: colors.textSecondary, fontSize: 12, marginTop: 3 },
  status: {
    backgroundColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statusNew: { backgroundColor: colors.primaryMuted },
  statusText: { fontSize: 10, color: colors.primary, fontWeight: "800", textTransform: "uppercase" },
  message: { color: colors.text, lineHeight: 20, marginTop: 12 },
  replyBubble: {
    marginTop: 12,
    padding: 10,
    borderLeftWidth: 3,
    borderLeftColor: colors.accent,
    backgroundColor: colors.primaryMuted,
  },
  replyLabel: { fontSize: 10, color: colors.primary, fontWeight: "800", textTransform: "uppercase" },
  replyText: { color: colors.text, marginTop: 3 },
  replyForm: { marginTop: 12, gap: 8 },
  replyInput: {
    minHeight: 80,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 10,
    backgroundColor: colors.surface,
    color: colors.text,
  },
  sendBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    alignItems: "center",
    paddingVertical: 12,
  },
  sendText: { color: colors.onPrimary, fontWeight: "700" },
  replyBtn: {
    alignSelf: "flex-start",
    marginTop: 12,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.full,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  replyBtnText: { color: colors.primary, fontWeight: "700" },
});
