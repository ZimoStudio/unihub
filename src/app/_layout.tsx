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
import * as Notifications from "expo-notifications";
import { Slot, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Toast from "react-native-toast-message";

SplashScreen.preventAutoHideAsync();

function RootGuard() {
  const { session, initializing } = useAuth();
  const { seen, ready } = useOnboarding();
  const segments = useSegments();
  const router = useRouter();
  const rootSegment = segments[0];
  const userId = session?.user.id;

  const handledNotification = useRef<string | null>(null);

  const [fontsLoaded] = useFonts({
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    InstrumentSans_400Regular,
    InstrumentSans_600SemiBold,
  });

  const appReady = !initializing && ready && fontsLoaded;

  const inAuth = rootSegment === "(auth)";
  const inOnboarding = rootSegment === "onboarding";

  useEffect(() => {
    if (!appReady) return;

    const inAuth = rootSegment === "(auth)";
    const inOnboarding = rootSegment === "onboarding";

    if (session) {
      if (inAuth || inOnboarding) {
        router.replace("/");
      }
    } else if (!seen) {
      if (!inOnboarding) {
        router.replace("/onboarding");
      }
    } else if (!inAuth) {
      router.replace("/login");
    }
  }, [appReady, session, seen, rootSegment, router]);

  // Buka halaman berkaitan apabila pengguna menekan push notification.
  useEffect(() => {
    if (!appReady || !userId) return;

    const openNotification = (response: Notifications.NotificationResponse) => {
      const notificationId = response.notification.request.identifier;

      if (handledNotification.current === notificationId) return;

      const data = response.notification.request.content.data;

      if (data?.type === "chat") {
        const conversationId = data?.conversationId;

        if (typeof conversationId !== "string" || !conversationId.trim()) {
          return;
        }

        handledNotification.current = notificationId;
        router.push(`/chat/${conversationId}`);
        return;
      }

      if (data?.type === "admin_report") {
        handledNotification.current = notificationId;
        router.push("/admin/reports");
      }
    };

    const subscription =
      Notifications.addNotificationResponseReceivedListener(openNotification);

    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response) openNotification(response);
      })
      .catch((error) => {
        console.error("Failed to get notification response:", error);
      });

    return () => {
      subscription.remove();
    };
  }, [appReady, userId, router]);

  useEffect(() => {
    if (appReady) SplashScreen.hideAsync();
  }, [appReady]);

  if (!appReady) return null;

  return <Slot />;
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <OnboardingProvider>
          <SavedProvider>
            <StatusBar style="dark" />
            <RootGuard />
            <Toast config={toastConfig} />
          </SavedProvider>
        </OnboardingProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
