import { theme } from "@/constants/appTheme";
import { useAuth } from "@/context/AuthContext";
import type { CodTransaction } from "@/lib/chat";
import { fetchMySales } from "@/lib/transactions";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Filter = "all" | "toShip" | "toReceive" | "completed";

export default function MySales() {
  const router = useRouter();
  const { session } = useAuth();
  const [items, setItems] = useState<CodTransaction[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!session?.user.id) return;
    try {
      setItems(await fetchMySales());
    } catch (error) {
      console.error("Gagal memuatkan jualan:", error);
    } finally {
      setLoading(false);
    }
  }, [session?.user.id]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void load();
    }, [load]),
  );

  const filtered = items.filter((item) => {
    if (filter === "all") return true;

    if (filter === "toShip") {
      return item.status === "pending" && !item.seller_confirmed_at;
    }

    if (filter === "toReceive") {
      return (
        item.status === "pending" &&
        !!item.seller_confirmed_at &&
        !item.buyer_confirmed_at
      );
    }

    return item.status === "completed";
  });

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.title}>My Sales</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.tabs}>
        {(["all", "toShip", "toReceive", "completed"] as Filter[]).map(
          (value) => (
            <Pressable
              key={value}
              onPress={() => setFilter(value)}
              style={[styles.tab, filter === value && styles.activeTab]}
            >
              <Text
                style={[styles.tabText, filter === value && styles.activeText]}
              >
                {value === "all"
                  ? "All"
                  : value === "toShip"
                    ? "To Ship"
                    : value === "toReceive"
                      ? "To Receive"
                      : "Completed"}
              </Text>
            </Pressable>
          ),
        )}
      </View>

      {loading ? (
        <ActivityIndicator
          style={{ marginTop: 40 }}
          color={theme.colors.primary}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {filtered.length === 0 ? (
            <Text style={styles.empty}>No sales yet.</Text>
          ) : (
            filtered.map((item) => (
              <Pressable
                key={item.id}
                style={styles.card}
                onPress={() => router.push(`/chat/${item.conversation_id}`)}
              >
                <Text style={styles.status}>
                  {item.status === "completed" ? "Completed" : "Pending"}
                </Text>
                <Text style={styles.detail}>
                  Transaction ID: {item.id.slice(0, 8)}
                </Text>
                <Text style={styles.detail}>
                  {new Date(item.created_at).toLocaleDateString()}
                </Text>
                <Text style={styles.link}>View transaction ›</Text>
              </Pressable>
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 18,
  },
  back: { fontSize: 30, color: theme.colors.text },
  title: {
    fontSize: 20,
    fontFamily: theme.fonts.heading,
    color: theme.colors.text,
  },
  tabs: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderColor: theme.colors.border,
  },
  tab: { flex: 1, alignItems: "center", padding: 14 },
  activeTab: { borderBottomWidth: 2, borderBottomColor: theme.colors.primary },
  tabText: { color: theme.colors.textMuted, fontSize: 13 },
  activeText: { color: theme.colors.primary, fontWeight: "700" },
  content: { padding: 16, gap: 12 },
  card: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 6,
  },
  status: { fontWeight: "700", color: theme.colors.primary },
  detail: { color: theme.colors.textMuted, fontSize: 13 },
  link: { color: theme.colors.primary, fontWeight: "700", marginTop: 6 },
  empty: { textAlign: "center", marginTop: 40, color: theme.colors.textMuted },
});
