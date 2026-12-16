import { toastConfig } from "@/components/AppToast";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { OnboardingProvider, useOnboarding } from "@/context/OnboardingContext";
import { SavedProvider } from "@/context/SavedContext";
import {
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/bricolage-grotesque";
import {
  InstrumentSans_400Regular,
  InstrumentSans_600SemiBold,
} from "@expo-google-fonts/instrument-sans";
import { Slot, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import Toast from "react-native-toast-message";

SplashScreen.preventAutoHideAsync();

function RootGuard() {
  const { session, loading } = useAuth();
  const { seen, ready } = useOnboarding();
  const segments = useSegments();
  const router = useRouter();

  const [fontsLoaded] = useFonts({
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    InstrumentSans_400Regular,
    InstrumentSans_600SemiBold,
  });
  const appReady = !loading && ready && fontsLoaded;

  useEffect(() => {
    if (!appReady) return;

    const inAuth = segments[0] === "(auth)";
    const inOnboarding = segments[0] === "onboarding";
    // Selepas kod disahkan, sesi wujud tapi user masih perlu tetapkan password baru
    const inRecovery =
      inAuth && (segments as string[])[1] === "forgot-password";

    if (session) {
      // Dah login: tak perlu tengok auth atau onboarding
      if ((inAuth && !inRecovery) || inOnboarding) router.replace("/");
    } else if (!seen) {
      // Belum login, kali pertama: tunjuk guide
      if (!inOnboarding) router.replace("/onboarding");
    } else {
      // Belum login, dah pernah tengok guide: ke login
      if (!inAuth) router.replace("/login");
    }
  }, [appReady, session, seen, segments]);

  useEffect(() => {
    if (appReady) SplashScreen.hideAsync();
  }, [appReady]);

  if (!appReady) return null;

  return <Slot />;
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <OnboardingProvider>
        <SavedProvider>
          <StatusBar style="dark" />
          <RootGuard />
          <Toast config={toastConfig} />
        </SavedProvider>
      </OnboardingProvider>
    </AuthProvider>
  );
}
