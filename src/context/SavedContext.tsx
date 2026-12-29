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

const EMPTY_IDS = new Set<string>();

export function SavedProvider({ children }: { children: ReactNode }) {
  const { session, isReadOnly } = useAuth();
  const userId = session?.user.id;

  const [savedState, setSavedState] = useState<{
    userId: string | null;
    favoriteIds: Set<string>;
    cartIds: Set<string>;
  }>({
    userId: null,
    favoriteIds: new Set(),
    cartIds: new Set(),
  });

  const hasCurrentUserData = savedState.userId === (userId ?? null);

  const favoriteIds = hasCurrentUserData ? savedState.favoriteIds : EMPTY_IDS;

  const cartIds = hasCurrentUserData ? savedState.cartIds : EMPTY_IDS;

  useEffect(() => {
    let cancelled = false;

    if (!userId) return;

    Promise.all([fetchSavedIds("favorites"), fetchSavedIds("cart_items")])
      .then(([favorites, cart]) => {
        if (cancelled) return;

        setSavedState({
          userId,
          favoriteIds: new Set(favorites),
          cartIds: new Set(cart),
        });
      })
      .catch((error) => {
        if (!cancelled) {
          console.warn("Failed to load saved items:", error);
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
      const currentIds = isFav ? favoriteIds : cartIds;
      const had = currentIds.has(listingId);

      if (!had && !isFav && cartIds.size >= CART_LIMIT) {
        toast.info(`Your cart is full (${CART_LIMIT} items)`);
        return false;
      }

      const apply = (add: boolean) => {
        setSavedState((prev) => {
          const base =
            prev.userId === userId
              ? prev
              : {
                  userId,
                  favoriteIds: new Set<string>(),
                  cartIds: new Set<string>(),
                };

          const nextIds = new Set(isFav ? base.favoriteIds : base.cartIds);

          if (add) nextIds.add(listingId);
          else nextIds.delete(listingId);

          return isFav
            ? { ...base, favoriteIds: nextIds }
            : { ...base, cartIds: nextIds };
        });
      };

      apply(!had);

      try {
        if (had) {
          await removeSaved(table, userId, listingId);
        } else {
          await addSaved(table, userId, listingId);
        }

        return true;
      } catch (error) {
        apply(had);
        toast.error(getAuthErrorMessage(error));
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
