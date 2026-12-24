import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

const KEY = "hasSeenOnboarding";

type OnboardingContextType = {
  seen: boolean;
  ready: boolean;
  completeOnboarding: () => Promise<void>;
  resetOnboarding: () => Promise<void>; // untuk test sahaja
};

const OnboardingContext = createContext<OnboardingContextType>({
  seen: false,
  ready: false,
  completeOnboarding: async () => {},
  resetOnboarding: async () => {},
});

export const useOnboarding = () => useContext(OnboardingContext);

export function OnboardingProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [seen, setSeen] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => setSeen(v === "true"))
      .catch(() => setSeen(false))
      .finally(() => setReady(true));
  }, []);

  const completeOnboarding = useCallback(async () => {
    setSeen(true);

    try {
      await AsyncStorage.setItem(KEY, "true");
    } catch (error) {
      console.warn("Failed to save onboarding status:", error);
    }
  }, []);

  const resetOnboarding = useCallback(async () => {
    setSeen(false);

    try {
      await AsyncStorage.removeItem(KEY);
    } catch (error) {
      console.warn("Failed to reset onboarding status:", error);
    }
  }, []);

  const value = useMemo(
    () => ({
      seen,
      ready,
      completeOnboarding,
      resetOnboarding,
    }),
    [seen, ready, completeOnboarding, resetOnboarding],
  );

  return (
    <OnboardingContext.Provider value={value}>
      {children}
    </OnboardingContext.Provider>
  );
}
