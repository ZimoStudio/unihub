import { supabase } from "@/lib/supabase";
import { Session } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState } from "react";
import { AppState } from "react-native";

type AuthContextType = {
  session: Session | null;
  loading: boolean;
  isPasswordRecovery: boolean;
};

const AuthContext = createContext<AuthContextType>({
  session: null,
  loading: true,
  isPasswordRecovery: false,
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
          // Bendera dahulu, kemudian session: tiada saat session wujud tanpa bendera
          setIsPasswordRecovery(true);
          setRawSession(newSession);
        } else if (event === "SIGNED_OUT") {
          // Session dahulu, kemudian bendera: tiada saat bendera padam tapi session masih ada
          setRawSession(null);
          setIsPasswordRecovery(false);
        } else {
          // Pada React Native, SIGNED_IN semasa recovery hanya datang daripada log masuk
          // sebenar, jadi ia menamatkan recovery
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

  // Semasa recovery, aplikasi melihat pengguna sebagai belum log masuk
  const session = isPasswordRecovery ? null : rawSession;

  return (
    <AuthContext.Provider value={{ session, loading, isPasswordRecovery }}>
      {children}
    </AuthContext.Provider>
  );
}
