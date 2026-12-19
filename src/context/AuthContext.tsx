import { registerPushToken } from "@/lib/push-notifications";
import { supabase } from "@/lib/supabase";
import { Session } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState } from "react";
import { AppState } from "react-native";

type AuthContextType = {
  session: Session | null;
  loading: boolean;
  isPasswordRecovery: boolean;
  isAdmin: boolean;
};

const AuthContext = createContext<AuthContextType>({
  session: null,
  loading: true,
  isPasswordRecovery: false,
  isAdmin: false,
});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [rawSession, setRawSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setRawSession(data.session);
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange(
      (event, newSession) => {
        if (event === "PASSWORD_RECOVERY") {
          setIsPasswordRecovery(true);
          setRawSession(newSession);
        } else if (event === "SIGNED_OUT") {
          setRawSession(null);
          setIsPasswordRecovery(false);
        } else {
          if (event === "SIGNED_IN") setIsPasswordRecovery(false);
          setRawSession(newSession);
        }
      },
    );

    const appStateSub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        supabase.auth.startAutoRefresh();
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

  const session = isPasswordRecovery ? null : rawSession;

  const isAdmin = session?.user.app_metadata?.role === "admin";

  useEffect(() => {
    const userId = session?.user.id;

    if (!userId) return;

    registerPushToken(userId);
  }, [session?.user.id]);

  return (
    <AuthContext.Provider
      value={{
        session,
        loading,
        isPasswordRecovery,
        isAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
