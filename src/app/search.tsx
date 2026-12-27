import { IconButton } from "@/components/IconButton";
import { SearchBar } from "@/components/SearchBar";
import { theme } from "@/constants/appTheme";
import {
  clearSearchHistory,
  getSearchHistory,
  removeSearchHistoryItem,
  saveSearchHistory,
} from "@/lib/search-history";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const POPULAR_SEARCHES = [
  "Textbooks",
  "Scientific calculator",
  "Laptop",
  "Mechanical keyboard",
  "Engineering books",
  "iPhone",
  "Headphones",
  "Drawing tools",
];

export default function Search() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [history, setHistory] = useState<string[]>([]);

  const loadHistory = useCallback(async () => {
    setHistory(await getSearchHistory());
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadHistory();
    }, [loadHistory]),
  );

  const submitSearch = async (value: string) => {
    const keyword = value.trim();
    if (!keyword) return;

    Keyboard.dismiss();
    await saveSearchHistory(keyword);
    setHistory(await getSearchHistory());

    router.push({
      pathname: "/browse",
      params: { q: keyword },
    });
  };

  const suggestions = query.trim()
    ? POPULAR_SEARCHES.filter((item) =>
        item.toLowerCase().includes(query.trim().toLowerCase()),
      )
    : POPULAR_SEARCHES;

  const removeHistory = async (value: string) => {
    await removeSearchHistoryItem(value);
    setHistory(await getSearchHistory());
  };

  const clearHistory = async () => {
    await clearSearchHistory();
    setHistory([]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <IconButton
          icon="arrow-back"
          label="Go back"
          onPress={() => router.back()}
        />

        <View style={styles.searchWrap}>
          <SearchBar
            value={query}
            onChangeText={setQuery}
            onSubmit={() => submitSearch(query)}
            placeholder="Search textbooks, gadgets..."
          />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {!query.trim() && history.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.heading}>Recent searches</Text>
              <Pressable onPress={clearHistory} hitSlop={8}>
                <Text style={styles.clearText}>Clear all</Text>
              </Pressable>
            </View>

            {history.map((item) => (
              <View key={item} style={styles.row}>
                <Pressable
                  style={styles.rowMain}
                  onPress={() => submitSearch(item)}
                >
                  <Ionicons
                    name="time-outline"
                    size={19}
                    color={theme.colors.textMuted}
                  />
                  <Text style={styles.rowText} numberOfLines={1}>
                    {item}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => removeHistory(item)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${item} from history`}
                >
                  <Ionicons
                    name="close"
                    size={19}
                    color={theme.colors.textMuted}
                  />
                </Pressable>
              </View>
            ))}
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.heading}>
            {query.trim() ? "Suggestions" : "Popular searches"}
          </Text>

          {suggestions.length > 0 ? (
            suggestions.map((item) => (
              <Pressable
                key={item}
                style={styles.row}
                onPress={() => submitSearch(item)}
              >
                <Ionicons
                  name="search-outline"
                  size={19}
                  color={theme.colors.textMuted}
                />
                <Text style={styles.rowText}>{item}</Text>
                <View style={styles.rowEnd}>
                  <Ionicons
                    name="arrow-undo-outline"
                    size={17}
                    color={theme.colors.textMuted}
                  />
                </View>
              </Pressable>
            ))
          ) : (
            <Text style={styles.emptyText}>
              No suggestions found. Press Enter to search this keyword.
            </Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    backgroundColor: theme.colors.background,
  },
  searchWrap: {
    flex: 1,
  },
  content: {
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.xxl,
  },
  section: {
    marginTop: theme.spacing.lg,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: theme.spacing.sm,
  },
  heading: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.font.lg,
    color: theme.colors.text,
    marginBottom: theme.spacing.sm,
  },
  clearText: {
    fontFamily: theme.fonts.bodyBold,
    fontSize: theme.font.sm,
    color: theme.colors.primary,
  },
  row: {
    minHeight: 45,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.border,
  },
  rowMain: {
    flex: 1,
    minHeight: 45,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  rowText: {
    flex: 1,
    fontFamily: theme.fonts.body,
    fontSize: theme.font.md,
    color: theme.colors.text,
  },
  rowEnd: {
    marginLeft: "auto",
  },
  emptyText: {
    fontFamily: theme.fonts.body,
    fontSize: theme.font.sm,
    color: theme.colors.textMuted,
    paddingVertical: theme.spacing.md,
  },
});
