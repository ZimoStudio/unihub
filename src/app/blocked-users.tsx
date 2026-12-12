import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { IconButton } from "@/components/IconButton";
import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { getAuthErrorMessage } from "@/lib/errors";
import { BlockedUser, fetchBlockedUsers, unblockUser } from "@/lib/safety";
import { toast } from "@/lib/toast";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function BlockedUsers() {
  const router = useRouter();
  const { session } = useAuth();
  const me = session?.user.id;
  const [items, setItems] = useState<BlockedUser[]>([]);

  const load = useCallback(() => {
    fetchBlockedUsers()
      .then(setItems)
      .catch((e) => toast.error(getAuthErrorMessage(e)));
  }, []);

  useFocusEffect(load);

  const onUnblock = async (id: string) => {
    if (!me) return;
    try {
      await unblockUser(me, id);
      setItems((prev) => prev.filter((x) => x.blocked_id !== id));
      toast.success("User unblocked");
    } catch (e) {
      toast.error(getAuthErrorMessage(e));
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <IconButton
          icon="arrow-back"
          label="Go back"
          onPress={() => router.replace("/settings")}
        />
        <Text style={styles.title}>Blocked users</Text>
      </View>

      <FlatList
        data={items}
        keyExtractor={(x) => x.blocked_id}
        contentContainerStyle={{ flexGrow: 1 }}
        ListEmptyComponent={
          <EmptyState
            icon="ban-outline"
            title="No blocked users"
            message="People you block can't see your listings or message you."
          />
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Avatar
              uri={item.profile?.avatar_url}
              name={item.profile?.full_name}
              size={44}
            />
            <Text style={styles.name} numberOfLines={1}>
              {item.profile?.full_name ?? "User"}
            </Text>
            <Button
              title="Unblock"
              variant="outline"
              size="sm"
              onPress={() => onUnblock(item.blocked_id)}
            />
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    padding: theme.spacing.lg,
  },
  title: {
    fontFamily: theme.fonts.display,
    fontSize: theme.font.xxl,
    color: theme.colors.text,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    backgroundColor: theme.colors.surface,
    borderTopWidth: theme.border.width,
    borderTopColor: theme.colors.border,
  },
  name: {
    flex: 1,
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
});
