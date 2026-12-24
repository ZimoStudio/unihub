import { useAuth } from "@/context/AuthContext";
import { getAuthErrorMessage } from "@/lib/errors";
import {
  addSaved,
  CART_LIMIT,
  fetchSavedIds,
  removeSaved,
  SavedTable,
} from "@/lib/saved";
import { toast } from "@/lib/toast";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

type SavedContextValue = {
  favoriteIds: Set<string>;
  cartIds: Set<string>;
  // Pulang true jika perubahan berjaya
  toggleFavorite: (listingId: string) => Promise<boolean>;
  toggleCart: (listingId: string) => Promise<boolean>;
};

const SavedContext = createContext<SavedContextValue | null>(null);

export function SavedProvider({ children }: { children: ReactNode }) {
  const { session, isReadOnly } = useAuth();
  const userId = session?.user.id;
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [cartIds, setCartIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;

    if (!userId) {
      setFavoriteIds(new Set());
      setCartIds(new Set());
      return;
    }

    setFavoriteIds(new Set());
    setCartIds(new Set());

    Promise.all([fetchSavedIds("favorites"), fetchSavedIds("cart_items")])
      .then(([f, c]) => {
        if (cancelled) return;

        setFavoriteIds(new Set(f));
        setCartIds(new Set(c));
      })
      .catch((e) => {
        if (!cancelled) {
          console.warn("Failed to load saved items:", e);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const toggle = useCallback(
    async (table: SavedTable, listingId: string): Promise<boolean> => {
      if (!userId || isReadOnly) return false;
      const isFav = table === "favorites";
      const setIds = isFav ? setFavoriteIds : setCartIds;
      const had = (isFav ? favoriteIds : cartIds).has(listingId);

      if (!had && !isFav && cartIds.size >= CART_LIMIT) {
        toast.info(`Your cart is full (${CART_LIMIT} items)`);
        return false;
      }

      const apply = (add: boolean) =>
        setIds((prev) => {
          const next = new Set(prev);
          if (add) next.add(listingId);
          else next.delete(listingId);
          return next;
        });

      apply(!had);
      try {
        if (had) await removeSaved(table, userId, listingId);
        else await addSaved(table, userId, listingId);
        return true;
      } catch (e) {
        apply(had);
        toast.error(getAuthErrorMessage(e));
        return false;
      }
    },
    [userId, isReadOnly, favoriteIds, cartIds],
  );

  const value = useMemo<SavedContextValue>(
    () => ({
      favoriteIds,
      cartIds,
      toggleFavorite: (id) => toggle("favorites", id),
      toggleCart: (id) => toggle("cart_items", id),
    }),
    [favoriteIds, cartIds, toggle],
  );

  return (
    <SavedContext.Provider value={value}>{children}</SavedContext.Provider>
  );
}

export function useSaved() {
  const ctx = useContext(SavedContext);
  if (!ctx) throw new Error("useSaved must be used inside SavedProvider");
  return ctx;
}
