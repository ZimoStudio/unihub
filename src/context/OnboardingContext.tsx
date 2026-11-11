import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext, useEffect, useState } from "react";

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

  const completeOnboarding = async () => {
    setSeen(true);
    try {
      await AsyncStorage.setItem(KEY, "true");
    } catch {}
  };

  const resetOnboarding = async () => {
    setSeen(false);
    try {
      await AsyncStorage.removeItem(KEY);
    } catch {}
  };

  return (
    <OnboardingContext.Provider
      value={{ seen, ready, completeOnboarding, resetOnboarding }}
    >
      {children}
    </OnboardingContext.Provider>
  );
}
