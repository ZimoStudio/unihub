import { ConfirmSheet } from "@/components/ConfirmSheet";
import { IconButton } from "@/components/IconButton";
import { MenuRow } from "@/components/MenuRow";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { signOut } from "@/lib/auth";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Settings() {
  const router = useRouter();
  const { isReadOnly } = useAuth();
  const [logoutOpen, setLogoutOpen] = useState(false);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <IconButton
            icon="arrow-back"
            label="Go back"
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace("/(tabs)/profile");
              }
            }}
          />
          <Text style={styles.title}>Settings</Text>
        </View>

        <Text style={styles.group}>Account</Text>
        <View style={styles.card}>
          {!isReadOnly && (
            <>
              <MenuRow
                icon="school-outline"
                label="Student Verification"
                onPress={() => router.push("/student-verification-settings")}
              />
              <MenuRow
                icon="storefront-outline"
                label="Seller Centre"
                onPress={() => router.push("/seller")}
              />
              <MenuRow
                icon="location-outline"
                label="My Address"
                onPress={() => router.push("/my-address")}
              />
            </>
          )}

          <MenuRow
            icon="log-out-outline"
            label="Log out"
            destructive
            onPress={() => setLogoutOpen(true)}
          />
        </View>

        {!isReadOnly && (
          <>
            <Text style={styles.group}>Privacy and safety</Text>
            <View style={styles.card}>
              <MenuRow
                icon="ban-outline"
                label="Blocked users"
                onPress={() => router.push("/blocked-users")}
              />
            </View>
          </>
        )}
      </ScrollView>

      <ConfirmSheet
        visible={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        title="Log out"
        icon="log-out-outline"
        heading="Log out of UniHub?"
        message="You'll need to log in again to buy, sell or chat."
        points={["Your listings and messages stay saved on your account."]}
        confirmLabel="Log out"
        destructive
        onConfirm={signOut}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  content: {
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.xxl,
  },
  header: { flexDirection: "row", alignItems: "center", gap: theme.spacing.sm },
  title: {
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xxl,
    color: theme.colors.text,
  },
  group: {
    marginTop: theme.spacing.sm,
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
  },
  card: {
    overflow: "hidden",
    borderRadius: theme.radius.md,
    borderWidth: theme.border.width,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
});
