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
  const { session, loading, isPasswordRecovery } = useAuth();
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

    const inRecovery =
      inAuth && (segments as string[])[1] === "forgot-password";

    // Recovery session bukan login biasa
    if (session && isPasswordRecovery) {
      // Benarkan pengguna berada dalam auth group,
      // termasuk halaman Login semasa membatalkan recovery.
      if (!inAuth) {
        router.replace("/forgot-password");
      }
      return;
    }

    if (session) {
      if (inAuth || inOnboarding) {
        router.replace("/");
      }
    } else if (!seen) {
      if (!inOnboarding) router.replace("/onboarding");
    } else {
      if (!inAuth) router.replace("/login");
    }
  }, [appReady, session, isPasswordRecovery, seen, segments]);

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
