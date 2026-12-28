import { ConfirmSheet } from "@/components/ConfirmSheet";
import { IconButton } from "@/components/IconButton";
import { MenuRow } from "@/components/MenuRow";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { signOut } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Settings() {
  const router = useRouter();
  const { isReadOnly, isAdmin } = useAuth();

  const [logoutOpen, setLogoutOpen] = useState(false);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);

  const deleteAccount = async () => {
    const { error } = await supabase.rpc("delete_my_account");

    if (error) throw error;

    setDeleteAccountOpen(false);

    // Clear the local session immediately after successful deletion.
    const { error: signOutError } = await supabase.auth.signOut({
      scope: "local",
    });

    if (signOutError) throw signOutError;
  };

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

        {!isReadOnly && !isAdmin && (
          <>
            <Text style={styles.group}>Danger zone</Text>

            <View style={styles.card}>
              <MenuRow
                icon="trash-outline"
                label="Delete Account"
                destructive
                onPress={() => setDeleteAccountOpen(true)}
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

      <ConfirmSheet
        visible={deleteAccountOpen}
        onClose={() => setDeleteAccountOpen(false)}
        title="Delete Account"
        icon="trash-outline"
        heading="Permanently delete your account?"
        message="This action cannot be undone. You will lose access to this UniHub account permanently."
        points={[
          "Your profile will be anonymized and your shop and listings will be hidden.",
          "Your cart, favourites, saved addresses and push tokens will be deleted.",
          "Transaction history, reviews and relevant records will be retained with your identity anonymized.",
          "Deletion is unavailable while you have pending COD proposals or active/disputed transactions.",
          "Your account cannot be recovered or reused on UniHub.",
        ]}
        confirmLabel="Delete permanently"
        destructive
        onConfirm={deleteAccount}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },

  content: {
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.xxl,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },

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
