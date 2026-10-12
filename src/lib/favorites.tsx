import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { toast } from "sonner";

interface FavoritesContextType {
  favorites: string[];
  isFavorite: (productId: string) => boolean;
  toggleFavorite: (productId: string, productName?: string) => void;
  count: number;
}

const FavoritesContext = createContext<FavoritesContextType | null>(null);

const STORAGE_KEY = "cloud-cafe-favorites";

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [favorites, setFavorites] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        setFavorites(JSON.parse(saved));
      }
    } catch {
      // ignore json error
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      // storage full
    }
  }, [favorites, loaded]);

  function isFavorite(productId: string) {
    return favorites.includes(productId);
  }

  function toggleFavorite(productId: string, productName?: string) {
    setFavorites((prev) => {
      const exists = prev.includes(productId);
      if (exists) {
        if (productName) toast.info(`تمت إزالة ${productName} من المفضلة`);
        return prev.filter((id) => id !== productId);
      } else {
        if (productName) toast.success(`تمت إضافة ${productName} إلى المفضلة ❤️`);
        return [...prev, productId];
      }
    });
  }

  return (
    <FavoritesContext.Provider
      value={{
        favorites,
        isFavorite,
        toggleFavorite,
        count: favorites.length,
      }}
    >
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) {
    throw new Error("useFavorites must be used within FavoritesProvider");
  }
  return ctx;
}
