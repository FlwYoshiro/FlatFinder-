import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./config/firebase";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { colors } from "./theme";
import { getUserProfile } from "./services/firestoreService";

import LoginScreen from "./screens/LoginScreen";
import SignupScreen from "./screens/SignupScreen";
import HomeScreen from "./screens/HomeScreen";
import ProfileScreen from "./screens/ProfileScreen";
import SettingsScreen from "./screens/SettingsScreen";
import MapsScreen from "./screens/MapsScreen";
import AddItemScreen from "./screens/AddItemScreen";
import ListingDetailScreen from "./screens/ListingDetailScreen";
import EditProfileScreen from "./screens/EditProfileScreen";
import MyListingsScreen from "./screens/MyListingsScreen";
import EditListingScreen from "./screens/EditListingScreen";
import BookingsScreen from "./screens/BookingsScreen";
import BookingScreen from "./screens/BookingScreen";
import PaymentScreen from "./screens/PaymentScreen";
import AnalyticsScreen from "./screens/AnalyticsScreen";
import AdminDashboardScreen from "./screens/AdminDashboardScreen";
import MLInsightsScreen from "./screens/MLInsightsScreen";
import SellerBookingsScreen from "./screens/SellerBookingsScreen";
import { DialogProvider } from "./components/ui/DialogProvider";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function MainTabs({ isAdmin }) {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        lazy: true,
        freezeOnBlur: true,
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 64,
          paddingBottom: 10,
          paddingTop: 6,
        },
        tabBarIcon: ({ focused, color, size }) => {
          const icons = {
            Home: focused ? "home" : "home-outline",
            Maps: focused ? "map" : "map-outline",
            Bookings: focused ? "calendar" : "calendar-outline",
            Booked: focused ? "receipt" : "receipt-outline",
            Analytics: focused ? "bar-chart" : "bar-chart-outline",
            Add: focused ? "add-circle" : "add-circle-outline",
            Profile: focused ? "person" : "person-outline",
            Admin: focused ? "shield" : "shield-outline",
          };
          return <Ionicons name={icons[route.name] || "ellipse"} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Maps" component={MapsScreen} />
      <Tab.Screen name="Bookings" component={BookingsScreen} />
      <Tab.Screen name="Booked" component={SellerBookingsScreen} />
      <Tab.Screen name="Analytics" component={AnalyticsScreen} />
      <Tab.Screen name="Add" component={AddItemScreen} />
      {isAdmin ? <Tab.Screen name="Admin" component={AdminDashboardScreen} /> : null}
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const profile = await getUserProfile(firebaseUser.uid);
          setIsAdmin(profile?.role === "admin");
        } catch {
          setIsAdmin(false);
        }
      } else {
        setIsAdmin(false);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <DialogProvider />
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {user ? (
          <>
            <Stack.Screen name="Main">
              {(props) => <MainTabs {...props} isAdmin={isAdmin} />}
            </Stack.Screen>
            <Stack.Screen
              name="ListingDetail"
              component={ListingDetailScreen}
              options={{ headerShown: true, title: "Property", headerTintColor: colors.primary }}
            />
            <Stack.Screen name="Booking" component={BookingScreen} options={{ presentation: "modal" }} />
            <Stack.Screen name="Payment" component={PaymentScreen} options={{ presentation: "modal" }} />
            <Stack.Screen name="EditProfile" component={EditProfileScreen} options={{ gestureEnabled: true }} />
            <Stack.Screen name="MyListings" component={MyListingsScreen} options={{ gestureEnabled: true }} />
            <Stack.Screen name="EditListing" component={EditListingScreen} options={{ gestureEnabled: true }} />
            <Stack.Screen name="MLInsights" component={MLInsightsScreen} options={{ gestureEnabled: true }} />
            <Stack.Screen name="SellerBookings" component={SellerBookingsScreen} options={{ gestureEnabled: true }} />
            <Stack.Screen name="Settings" component={SettingsScreen} options={{ gestureEnabled: true }} />
          </>
        ) : (
          <>
            <Stack.Screen name="Login" component={LoginScreen} options={{ gestureEnabled: false }} />
            <Stack.Screen name="Signup" component={SignupScreen} options={{ gestureEnabled: false }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
