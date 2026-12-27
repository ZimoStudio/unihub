import AsyncStorage from "@react-native-async-storage/async-storage";

const SEARCH_HISTORY_KEY = "@unihub/search-history";
const MAX_HISTORY = 10;

export async function getSearchHistory(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(SEARCH_HISTORY_KEY);
    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter(
        (item): item is string =>
          typeof item === "string" && item.trim().length > 0,
      )
      .slice(0, MAX_HISTORY);
  } catch {
    return [];
  }
}

export async function saveSearchHistory(query: string): Promise<void> {
  const value = query.trim();
  if (!value) return;

  const current = await getSearchHistory();
  const updated = [
    value,
    ...current.filter((item) => item.toLowerCase() !== value.toLowerCase()),
  ].slice(0, MAX_HISTORY);

  await AsyncStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(updated));
}

export async function clearSearchHistory(): Promise<void> {
  await AsyncStorage.removeItem(SEARCH_HISTORY_KEY);
}

export async function removeSearchHistoryItem(query: string): Promise<void> {
  const current = await getSearchHistory();
  const updated = current.filter(
    (item) => item.toLowerCase() !== query.toLowerCase(),
  );

  await AsyncStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(updated));
}
