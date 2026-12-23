import { useState, useEffect } from "react";
import { AppState } from "react-native";
import * as Network from "expo-network";

export function useNetworkStatus() {
  const [isOnline, setIsOnline] = useState(true);

  const check = async () => {
    const state = await Network.getNetworkStateAsync();
    const reachable = state.isInternetReachable;
    setIsOnline(!!state.isConnected && (reachable === null || !!reachable));
  };

  useEffect(() => {
    check();

    // Re-check whenever the app comes back to the foreground
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") check();
    });

    return () => sub.remove();
  }, []);

  return isOnline;
}
