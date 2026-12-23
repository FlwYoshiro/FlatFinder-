import { useEffect, useState } from "react";
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { collection, onSnapshot, orderBy, query, updateDoc, doc } from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import { auth, db } from "../config/firebase";
import { GradientHeader } from "../components/ui/GradientHeader";
import { GlassCard } from "../components/ui/GlassCard";
import { showAlert } from "../helpers/showAlert";
import { colors, spacing } from "../theme";

export default function NotificationsScreen({ navigation }) {
  const [notifications, setNotifications] = useState([]);
  const uid = auth.currentUser?.uid;

  useEffect(() => {
    if (!uid) return undefined;
    const ref = collection(db, "notifications", uid, "items");
    const q = query(ref, orderBy("createdAt", "desc"));
    return onSnapshot(q, (snapshot) => {
      setNotifications(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
    }, (error) => {
      showAlert("Notifications unavailable", error.message || "Could not load booking updates.");
    });
  }, [uid]);

  const openNotification = async (item) => {
    if (!item.read) {
      try {
        await updateDoc(doc(db, "notifications", uid, "items", item.id), { read: true });
      } catch (error) {
        showAlert("Could not update notification", error.message || "Please try again.");
      }
    }
    if (item.bookingId) {
      navigation.navigate("BookingDetails", { bookingId: item.bookingId });
    }
  };

  return (
    <View style={styles.screen}>
      <GradientHeader title="Updates" subtitle="Booking and payment notifications" />
      <FlatList
        data={notifications}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <GlassCard>
            <Text style={styles.emptyTitle}>{uid ? "You’re all caught up" : "Sign in for booking updates"}</Text>
            <Text style={styles.body}>
              {uid ? "Booking and payment updates will appear here." : "Payment and booking notifications are private to your account."}
            </Text>
          </GlassCard>
        }
        renderItem={({ item }) => (
          <TouchableOpacity onPress={() => openNotification(item)} activeOpacity={0.85}>
            <GlassCard style={!item.read && styles.unread}>
              <View style={styles.row}>
                <View style={styles.icon}>
                  <Ionicons name="notifications-outline" size={18} color={colors.primary} />
                </View>
                <View style={styles.copy}>
                  <Text style={styles.title}>{item.title}</Text>
                  <Text style={styles.body}>{item.body}</Text>
                  <Text style={styles.status}>{item.status}</Text>
                </View>
                {!item.read ? <View style={styles.dot} /> : null}
              </View>
            </GlassCard>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { padding: spacing.md, paddingBottom: 100, gap: spacing.sm, flexGrow: 1 },
  unread: { borderColor: colors.primary, borderWidth: 1.5 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  icon: { width: 40, height: 40, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: colors.primaryMuted },
  copy: { flex: 1 },
  title: { color: colors.text, fontWeight: "800", fontSize: 15 },
  body: { color: colors.textSecondary, marginTop: 4, lineHeight: 20 },
  status: { color: colors.primary, marginTop: 8, fontWeight: "700", fontSize: 12 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accentBlue },
  emptyTitle: { color: colors.text, fontWeight: "800", fontSize: 18 },
});
