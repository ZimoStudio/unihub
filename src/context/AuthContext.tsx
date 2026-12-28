import { registerPushToken } from "@/lib/push-notifications";
import { shouldSuppressSignupVerificationSession } from "@/lib/signup-verification-session";
import { supabase } from "@/lib/supabase";
import { Session } from "@supabase/supabase-js";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Alert, AppState } from "react-native";

type AccountStatus = "active" | "read_only" | "blocked" | "unknown";

type AuthContextType = {
  session: Session | null;
  loading: boolean;
  initializing: boolean;
  isPasswordRecovery: boolean;
  isAdmin: boolean;
  accountStatus: AccountStatus;
  isReadOnly: boolean;
};

const AuthContext = createContext<AuthContextType>({
  session: null,
  loading: true,
  initializing: true,
  isPasswordRecovery: false,
  isAdmin: false,
  accountStatus: "unknown",
  isReadOnly: false,
});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [rawSession, setRawSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [accountStatus, setAccountStatus] = useState<AccountStatus>("unknown");
  const [checkVersion, setCheckVersion] = useState(0);
  const [initializing, setInitializing] = useState(true);

  const requestVersion = useRef(0);
  const blockedAlertShown = useRef(false);

  // Listen to authentication changes.
  useEffect(() => {
    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted) return;

        if (error) {
          console.error("Failed to restore session:", error);
        }

        setRawSession(data.session);
      })
      .finally(() => {
        if (mounted) {
          setInitializing(false);
        }
      });

    const { data: sub } = supabase.auth.onAuthStateChange(
      (event, newSession) => {
        if (
          event === "SIGNED_IN" &&
          shouldSuppressSignupVerificationSession()
        ) {
          return;
        }

        if (event === "PASSWORD_RECOVERY") {
          setIsPasswordRecovery(true);
          setRawSession(newSession);
        } else if (event === "SIGNED_OUT") {
          setRawSession(null);
          setIsPasswordRecovery(false);
          setAccountStatus("unknown");
          setLoading(false);
          blockedAlertShown.current = false;
        } else {
          if (event === "SIGNED_IN") {
            setIsPasswordRecovery(false);
            blockedAlertShown.current = false;
          }

          setRawSession(newSession);
        }
      },
    );

    const appStateSub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        supabase.auth.startAutoRefresh();
        setCheckVersion((version) => version + 1);
      } else {
        supabase.auth.stopAutoRefresh();
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
      appStateSub.remove();
    };
  }, []);

  // Check account moderation status whenever the session changes
  // and whenever the app returns to the foreground.
  useEffect(() => {
    let cancelled = false;
    const currentRequest = ++requestVersion.current;

    const checkAccountStatus = async () => {
      if (!rawSession) {
        setAccountStatus("unknown");
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        const { data, error } = await supabase.rpc("get_my_account_status");

        if (error) throw error;

        const status = data as AccountStatus;

        if (!["active", "read_only", "blocked"].includes(status)) {
          throw new Error("Invalid account status returned");
        }

        if (cancelled || currentRequest !== requestVersion.current) {
          return;
        }

        setAccountStatus(status);

        if (status === "blocked") {
          if (!blockedAlertShown.current) {
            blockedAlertShown.current = true;

            Alert.alert(
              "Account blocked",
              "Your UniHub account has been blocked. You can no longer access the application.",
              [{ text: "OK" }],
            );
          }

          await supabase.auth.signOut();
          return;
        }
      } catch (error) {
        if (cancelled || currentRequest !== requestVersion.current) {
          return;
        }

        console.error("Failed to check account status:", error);

        setAccountStatus("unknown");
        setRawSession(null);

        Alert.alert(
          "Unable to verify account",
          "UniHub could not verify your account status. Please sign in again when your connection is available.",
          [{ text: "OK" }],
        );

        await supabase.auth.signOut();
      } finally {
        if (!cancelled && currentRequest === requestVersion.current) {
          setLoading(false);
        }
      }
    };

    checkAccountStatus();

    return () => {
      cancelled = true;
    };
  }, [rawSession, checkVersion]);

  const session = isPasswordRecovery ? null : rawSession;

  const isAdmin = session?.user.app_metadata?.role === "admin";
  const isReadOnly = accountStatus === "read_only";

  const authValue = useMemo(
    () => ({
      session,
      loading,
      initializing,
      isPasswordRecovery,
      isAdmin,
      accountStatus,
      isReadOnly,
    }),
    [
      session,
      loading,
      initializing,
      isPasswordRecovery,
      isAdmin,
      accountStatus,
      isReadOnly,
    ],
  );

  // Register push token after account status has been checked.
  useEffect(() => {
    const userId = session?.user.id;

    if (!userId || loading || accountStatus === "blocked") return;

    registerPushToken(userId);
  }, [session?.user.id, loading, accountStatus]);

  return (
    <AuthContext.Provider value={authValue}>{children}</AuthContext.Provider>
  );
}
