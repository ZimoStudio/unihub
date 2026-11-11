import { AuthProvider, useAuth } from "@/context/AuthContext";
import { OnboardingProvider, useOnboarding } from "@/context/OnboardingContext";
import { Slot, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import Toast from "react-native-toast-message";

SplashScreen.preventAutoHideAsync();

function RootGuard() {
  const { session, loading } = useAuth();
  const { seen, ready } = useOnboarding();
  const segments = useSegments();
  const router = useRouter();

  const appReady = !loading && ready;

  useEffect(() => {
    if (!appReady) return;

    const inAuth = segments[0] === "(auth)";
    const inOnboarding = segments[0] === "onboarding";

    if (session) {
      // Dah login: tak perlu tengok auth atau onboarding
      if (inAuth || inOnboarding) router.replace("/");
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
        <RootGuard />
        <Toast />
      </OnboardingProvider>
    </AuthProvider>
  );
}
