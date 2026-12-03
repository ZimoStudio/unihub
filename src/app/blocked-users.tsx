import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import { getAuthErrorMessage } from "@/lib/errors";
import { BlockedUser, fetchBlockedUsers, unblockUser } from "@/lib/safety";
import { toast } from "@/lib/toast";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
    FlatList,
    Image,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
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
      <FlatList
        data={items}
        keyExtractor={(x) => x.blocked_id}
        ListHeaderComponent={
          <View style={styles.header}>
            <Pressable onPress={() => router.replace("/profile")} hitSlop={12}>
              <Text style={styles.back}>← Back</Text>
            </Pressable>
            <Text style={styles.heading}>Blocked users</Text>
          </View>
        }
        ListEmptyComponent={
          <Text style={styles.empty}>You haven't blocked anyone.</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={styles.avatar}>
              {item.profile?.avatar_url ? (
                <Image
                  source={{ uri: item.profile.avatar_url }}
                  style={styles.avatarImg}
                />
              ) : (
                <Text style={styles.avatarText}>
                  {(item.profile?.full_name ?? "?").charAt(0).toUpperCase()}
                </Text>
              )}
            </View>
            <Text style={styles.name} numberOfLines={1}>
              {item.profile?.full_name ?? "User"}
            </Text>
            <Pressable
              onPress={() => onUnblock(item.blocked_id)}
              style={styles.btn}
              hitSlop={8}
            >
              <Text style={styles.btnText}>Unblock</Text>
            </Pressable>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  header: { padding: theme.spacing.lg, gap: 6 },
  back: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.textMuted,
  },
  heading: {
    fontFamily: theme.fonts.display,
    fontSize: 34,
    letterSpacing: -1,
    color: theme.colors.text,
  },
  empty: {
    padding: theme.spacing.lg,
    fontFamily: theme.fonts.body,
    color: theme.colors.textMuted,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.text,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImg: { width: "100%", height: "100%" },
  avatarText: {
    fontFamily: theme.fonts.display,
    color: theme.colors.surface,
    fontSize: 20,
  },
  name: {
    flex: 1,
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  btn: {
    borderWidth: 1.5,
    borderColor: theme.colors.text,
    borderRadius: theme.radius.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 6,
  },
  btnText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.text,
  },
});
