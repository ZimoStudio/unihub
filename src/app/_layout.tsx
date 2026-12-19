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
import Toast from "react-native-toast-message";

SplashScreen.preventAutoHideAsync();

function RootGuard() {
  const { session, loading } = useAuth();
  const { seen, ready } = useOnboarding();
  const segments = useSegments();
  const router = useRouter();

  const handledNotification = useRef<string | null>(null);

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

    if (session) {
      if (inAuth || inOnboarding) router.replace("/");
    } else if (!seen) {
      if (!inOnboarding) router.replace("/onboarding");
    } else if (!inAuth) {
      router.replace("/login");
    }
  }, [appReady, session, seen, segments, router]);

  // Buka chat apabila pengguna menekan notifikasi chat.
  useEffect(() => {
    if (!appReady || !session) return;

    const openChatFromNotification = (
      response: Notifications.NotificationResponse,
    ) => {
      const notificationId = response.notification.request.identifier;

      if (handledNotification.current === notificationId) return;

      const data = response.notification.request.content.data;

      if (data?.type !== "chat") return;

      const conversationId = data?.conversationId;

      if (typeof conversationId !== "string" || !conversationId.trim()) {
        return;
      }

      handledNotification.current = notificationId;

      router.push(`/chat/${conversationId}`);
    };

    // Aplikasi sedang dibuka atau berada di background.
    const subscription = Notifications.addNotificationResponseReceivedListener(
      openChatFromNotification,
    );

    // Aplikasi dibuka melalui notifikasi ketika ditutup sepenuhnya.
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response) {
          openChatFromNotification(response);
        }
      })
      .catch((error) => {
        console.error("Failed to get notification response:", error);
      });

    return () => {
      subscription.remove();
    };
  }, [appReady, session, router]);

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
