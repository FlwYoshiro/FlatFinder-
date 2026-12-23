import { DarkTheme, DefaultTheme, NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./config/firebase";
import { useEffect, useState } from "react";
import { ActivityIndicator, View, useWindowDimensions } from "react-native";
import { StatusBar } from "expo-status-bar";
import { colorScheme, colors } from "./theme";
import LiquidTabBar from "./components/ui/LiquidTabBar";

import LandingScreen from "./screens/LandingScreen";
import LoginScreen from "./screens/LoginScreen";
import SignupScreen from "./screens/SignupScreen";
import ForgotPasswordScreen from "./screens/ForgotPasswordScreen";
import HomeScreen from "./screens/HomeScreen";
import ProfileScreen from "./screens/ProfileScreen";
import SettingsScreen from "./screens/SettingsScreen";
import MapsScreen from "./screens/MapsScreen";
import ListingDetailScreen from "./screens/ListingDetailScreen";
import EditProfileScreen from "./screens/EditProfileScreen";
import BookingsScreen from "./screens/BookingsScreen";
import BookingScreen from "./screens/BookingScreen";
import BookingDetailsScreen from "./screens/BookingDetailsScreen";
import SavedScreen from "./screens/SavedScreen";
import NotificationsScreen from "./screens/NotificationsScreen";
import MyListingsScreen from "./screens/MyListingsScreen";
import AddItemScreen from "./screens/AddItemScreen";
import EditListingScreen from "./screens/EditListingScreen";
import MLInsightsScreen from "./screens/MLInsightsScreen";
import AnalyticsScreen from "./screens/AnalyticsScreen";
import AdminDashboardScreen from "./screens/AdminDashboardScreen";
import AdminPropertiesScreen from "./screens/AdminPropertiesScreen";
import AdminLoginScreen from "./screens/AdminLoginScreen";
import AdminSettingsScreen from "./screens/AdminSettingsScreen";
import AdminUsersScreen from "./screens/AdminUsersScreen";
import InquiriesScreen from "./screens/InquiriesScreen";
import { hasAdminAccess } from "./services/adminAccessService";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function MainTabs() {
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  return (
    <Tab.Navigator
      screenOptions={() => ({
        lazy: true,
        freezeOnBlur: true,
        headerShown: false,
        sceneStyle: {
          backgroundColor: colors.background,
          ...(wide ? { marginLeft: 220 } : {}),
        },
      })}
      tabBar={(props) => <LiquidTabBar {...props} />}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Maps" component={MapsScreen} />
      <Tab.Screen name="Saved" component={SavedScreen} />
      <Tab.Screen name="Bookings" component={BookingsScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const baseNavigationTheme = colorScheme === "dark" ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...baseNavigationTheme,
    colors: {
      ...baseNavigationTheme.colors,
      primary: colors.accentBlue,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      notification: colors.accent,
    },
  };

  useEffect(() => {
    let active = true;
    let authChange = 0;
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      const currentChange = ++authChange;
      setUser(firebaseUser);
      setLoading(true);
      try {
        const admin = firebaseUser ? await hasAdminAccess(firebaseUser) : false;
        if (active && currentChange === authChange) setIsAdmin(admin);
      } catch (error) {
        console.warn("[auth role check]", error.message);
        if (active && currentChange === authChange) setIsAdmin(false);
      } finally {
        if (active && currentChange === authChange) setLoading(false);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer theme={navigationTheme}>
      <StatusBar
        style={colorScheme === "dark" ? "light" : "dark"}
        backgroundColor={colors.background}
      />
      <Stack.Navigator
        key={user?.uid || "public"}
        initialRouteName={user ? (isAdmin ? "AdminDashboard" : "Main") : "Landing"}
        screenOptions={{ headerShown: false }}
      >
        <Stack.Screen name="Main" component={MainTabs} />
        <Stack.Screen
          name="ListingDetail"
          component={ListingDetailScreen}
          options={{ headerShown: true, title: "Property", headerTintColor: colors.primary }}
        />
        <Stack.Screen name="Booking" component={BookingScreen} options={{ presentation: "modal" }} />
        <Stack.Screen name="BookingDetails" component={BookingDetailsScreen} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        {user ? (
          <>
            <Stack.Screen name="Inquiries" component={InquiriesScreen} />
            <Stack.Screen name="EditProfile" component={EditProfileScreen} options={{ gestureEnabled: true }} />
            <Stack.Screen name="Settings" component={SettingsScreen} options={{ gestureEnabled: true }} />
            <Stack.Screen name="MyListings" component={MyListingsScreen} />
            <Stack.Screen name="AddItem" component={AddItemScreen} />
            <Stack.Screen name="EditListing" component={EditListingScreen} />
            <Stack.Screen name="MLInsights" component={MLInsightsScreen} />
            <Stack.Screen name="Analytics" component={AnalyticsScreen} />
            <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} />
            <Stack.Screen name="AdminProperties" component={AdminPropertiesScreen} />
            <Stack.Screen name="AdminSettings" component={AdminSettingsScreen} />
            <Stack.Screen name="AdminUsers" component={AdminUsersScreen} />
          </>
        ) : (
          <>
            <Stack.Screen name="Landing" component={LandingScreen} />
            <Stack.Screen name="Login" component={LoginScreen} options={{ gestureEnabled: false }} />
            <Stack.Screen name="Signup" component={SignupScreen} options={{ gestureEnabled: false }} />
            <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
            <Stack.Screen name="AdminLogin" component={AdminLoginScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
