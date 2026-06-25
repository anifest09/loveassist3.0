import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { Platform } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { useIconFonts } from "@/src/hooks/use-icon-fonts";
import { useAppFonts } from "@/src/hooks/use-app-fonts";
import { AuthProvider } from "@/src/auth-context";
import { COLORS } from "@/src/theme";

SplashScreen.preventAutoHideAsync();

// Web fix: `expo start --web` (dev) does NOT apply `app/+html.tsx`, so the
// `#root` element collapses to height:0 and every flex:1 screen renders blank
// (content is clipped by the ScrollView's `overflow:hidden`). We inject the
// same root-fill rule production uses so dev + web behave identically.
if (Platform.OS === "web" && typeof document !== "undefined") {
  const STYLE_ID = "loveassist-web-root-fix";
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      html, body, #root { height: 100%; }
      body { margin: 0; overflow: hidden; }
      body > div:first-child,
      #root > div:first-child { position: fixed; top: 0; left: 0; right: 0; bottom: 0; }
    `;
    document.head.appendChild(style);
  }
}

export default function RootLayout() {
  const [iconLoaded, iconError] = useIconFonts();
  const [appLoaded, appError] = useAppFonts();

  const ready = (iconLoaded || iconError) && (appLoaded || appError);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: COLORS.bgBase }}>
      <SafeAreaProvider>
        <AuthProvider>
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: COLORS.bgBase },
              animation: "fade",
            }}
          />
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
