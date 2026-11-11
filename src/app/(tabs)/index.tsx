import { useAuth } from "@/context/AuthContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { signOut } from "@/lib/auth";
import { toast } from "@/lib/toast";
import { Button, Text, View } from "react-native";

export default function Home() {
  const { session } = useAuth();
  const { resetOnboarding } = useOnboarding();

  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        gap: 12,
      }}
    >
      <Text style={{ fontSize: 20 }}>Selamat datang!</Text>
      <Text>{session?.user.email}</Text>
      <Button title="Logout" onPress={() => signOut()} />
      <Button
        title="Test toast"
        onPress={() => toast.error("Email atau password salah")}
      />
      <Button
        title="Reset onboarding (dev)"
        onPress={async () => {
          await resetOnboarding();
          await signOut();
        }}
      />
    </View>
  );
}
