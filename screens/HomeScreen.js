import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import {
  View, Text, TouchableOpacity, ScrollView, FlatList,
  StatusBar, ActivityIndicator, StyleSheet, Modal,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { auth } from "../config/firebase";
import { subscribeToSaved, toggleSaved } from "../services/firestoreService";
import { subscribeToLiveListings } from "../services/liveListingsService";
import { showAlert } from "../helpers/showAlert";
import { SearchBar } from "../components/SearchBar";
import { ListingCard } from "../components/ListingCard";
import { OfflineBanner } from "../components/OfflineBanner";
import { CategoryChips } from "../components/ui/CategoryChips";
import { DistrictPicker } from "../components/ui/DistrictPicker";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import { sortByProximity, formatDistance } from "../algorithms/haversine";
import { searchAndRank } from "../algorithms/searchRanking";
import { dealScore } from "../ml/ensemblePredictor";
import { RecommendationEngine } from "../ml/recommendationEngine";
import { matchesCategory } from "../config/propertyTypes";
import { listingMatchesDistrict } from "../helpers/districtMatch";
import { colors, spacing, radius, typography, shadows } from "../theme";

function RecommendationStrip({ recommendations, onPress }) {
  if (!recommendations?.length) return null;
  return (
    <View style={styles.recSection}>
      <Text style={styles.recTitle}>Popular in Nepal</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {recommendations.map((item) => (
          <TouchableOpacity key={item.id} style={[styles.recCard, shadows.card]} onPress={() => onPress(item.id)}>
            <Text style={styles.recCardTitle} numberOfLines={1}>{item.title}</Text>
            <Text style={styles.recCardSub}>{item.district || item.city}</Text>
            <Text style={styles.recCardPrice}>Rs.{item.price}/mo</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

export default function HomeScreen({ navigation }) {
  const isOnline = useNetworkStatus();
  const [listings, setListings] = useState([]);
  const [savedIds, setSavedIds] = useState([]);
  const [activeCategory, setActiveCategory] = useState("all");
  const [selectedDistrict, setSelectedDistrict] = useState(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [nearMe, setNearMe] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [userLocation, setUserLocation] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [filterOpen, setFilterOpen] = useState(false);
  const [liveCount, setLiveCount] = useState(0);

  const recEngine = useRef(new RecommendationEngine());
  const uid = auth.currentUser?.uid;

  useEffect(() => {
    const unsubListings = subscribeToLiveListings((data) => {
      setListings(data || []);
      setLiveCount((data || []).filter((l) => l.isLive).length);
      setLoading(false);
    }, { maxResults: 200, includeSamples: true });

    const loadingCap = setTimeout(() => setLoading(false), 5000);

    let unsubSaved = () => {};
    if (uid) unsubSaved = subscribeToSaved(uid, setSavedIds);
    return () => {
      clearTimeout(loadingCap);
      unsubListings();
      unsubSaved();
    };
  }, [uid]);

  useEffect(() => {
    const saved = listings.filter((l) => savedIds.includes(l.id));
    recEngine.current.load(listings, saved);
    setRecommendations(
      saved.length > 0 ? recEngine.current.recommend(6) : recEngine.current.popularFallback(6)
    );
  }, [listings, savedIds]);

  const searchedListings = useMemo(() => {
    const q = search.trim();
    if (!q) return listings;
    return searchAndRank(listings, q);
  }, [listings, search]);

  const filteredListings = useMemo(() => {
    let list = searchedListings.filter((l) => matchesCategory(l, activeCategory));
    if (selectedDistrict?.name) {
      list = list.filter((l) => listingMatchesDistrict(l, selectedDistrict));
    }
    if (nearMe && userLocation) {
      list = sortByProximity(list, userLocation.lat, userLocation.lng);
    }
    return list;
  }, [searchedListings, activeCategory, selectedDistrict, nearMe, userLocation]);

  const handleNearMeToggle = useCallback(async () => {
    if (nearMe) { setNearMe(false); return; }
    setLocationLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        showAlert("Permission denied", "Enable location for Near Me.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      setNearMe(true);
    } catch {
      showAlert("Location error", "Could not get your location.");
    } finally {
      setLocationLoading(false);
    }
  }, [nearMe]);

  const handleSaveToggle = useCallback(async (listingId, currentlySaved) => {
    if (!uid) return showAlert("Sign in required", "Please sign in to save listings.");
    await toggleSaved(uid, listingId, currentlySaved);
  }, [uid]);

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="dark-content" />
      {!isOnline && <OfflineBanner />}

      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.greeting}>FlatFinder</Text>
            <Text style={styles.greetingSub}>Nepal rentals · 48 districts · ML 2020–2026</Text>
          </View>
          <TouchableOpacity style={styles.bellBtn}>
            <Ionicons name="notifications-outline" size={22} color={colors.text} />
            <View style={styles.bellDot} />
          </TouchableOpacity>
        </View>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          onFilterPress={() => setFilterOpen(true)}
        />
        <CategoryChips selected={activeCategory} onSelect={setActiveCategory} />
        <View style={styles.resultRow}>
          <Text style={styles.resultCount}>
            {filteredListings.length} results · {liveCount} live
          </Text>
          <TouchableOpacity onPress={handleNearMeToggle} disabled={locationLoading}>
            <Text style={[styles.nearMe, nearMe && styles.nearMeActive]}>
              {locationLoading ? "…" : nearMe ? "Nearest ✓" : "Near me"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
      ) : (
        <FlatList
          data={filteredListings}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            !search.trim() ? (
              <RecommendationStrip
                recommendations={recommendations}
                onPress={(id) => {
                  const item = recommendations.find((r) => r.id === id);
                  navigation.navigate("ListingDetail", {
                    listingId: id,
                    listingPreview: item?.isSample ? item : undefined,
                  });
                }}
              />
            ) : null
          }
          ListEmptyComponent={
            <Text style={styles.empty}>No properties in this area. Try another district or category.</Text>
          }
          renderItem={({ item }) => {
            const deal = dealScore(item);
            return (
              <ListingCard
                item={item}
                isSaved={savedIds.includes(item.id)}
                onSaveToggle={handleSaveToggle}
                onPress={() => navigation.navigate("ListingDetail", {
                  listingId: item.id,
                  listingPreview: item.isSample ? item : undefined,
                })}
                dealBadge={deal?.label}
                distanceLabel={nearMe && item.distanceKm != null ? formatDistance(item.distanceKm) : null}
              />
            );
          }}
        />
      )}

      <Modal visible={filterOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, shadows.elevated]}>
            <Text style={styles.modalTitle}>Filter by destination</Text>
            <DistrictPicker
              value={selectedDistrict?.name}
              onChange={(d) => setSelectedDistrict(d)}
            />
            <TouchableOpacity
              style={styles.clearBtn}
              onPress={() => { setSelectedDistrict(null); setFilterOpen(false); }}
            >
              <Text style={styles.clearText}>Clear district filter</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.applyBtn} onPress={() => setFilterOpen(false)}>
              <Text style={styles.applyText}>Apply</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    paddingTop: 56,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    backgroundColor: colors.background,
  },
  headerTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.md },
  greeting: { ...typography.hero, color: colors.text },
  greetingSub: { fontSize: 12, color: colors.primary, fontWeight: "700", marginTop: 2 },
  bellBtn: { padding: 8 },
  bellDot: {
    position: "absolute", top: 8, right: 8, width: 8, height: 8,
    borderRadius: 4, backgroundColor: colors.accent,
  },
  resultRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 8, marginBottom: 4 },
  resultCount: { fontSize: 13, color: colors.textSecondary, fontWeight: "600" },
  nearMe: { fontSize: 13, color: colors.primary, fontWeight: "700" },
  nearMeActive: { color: colors.text },
  list: { paddingHorizontal: spacing.lg, paddingBottom: 24 },
  empty: { textAlign: "center", color: colors.textMuted, marginTop: 48, paddingHorizontal: 24 },
  recSection: { marginBottom: 16 },
  recTitle: { ...typography.label, color: colors.textMuted, marginBottom: 10 },
  recCard: {
    width: 140, padding: 12, marginRight: 10, backgroundColor: colors.surface,
    borderRadius: radius.md,
  },
  recCardTitle: { fontWeight: "700", fontSize: 13 },
  recCardSub: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  recCardPrice: { fontSize: 14, fontWeight: "800", color: colors.primary, marginTop: 6 },
  modalOverlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: "flex-end" },
  modalSheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.lg },
  modalTitle: { ...typography.h2, marginBottom: spacing.md },
  clearBtn: { marginTop: spacing.md, alignItems: "center" },
  clearText: { color: colors.accent, fontWeight: "600" },
  applyBtn: { backgroundColor: colors.primary, borderRadius: radius.md, padding: 16, alignItems: "center", marginTop: spacing.md },
  applyText: { color: "#fff", fontWeight: "800", fontSize: 16 },
});
