import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type CartItem = {
  key: string;
  productId: string;
  optionId: string | null;
  optionName: string | null;
  name: string;
  price: number;
  imageUrl: string | null;
  quantity: number;
  notes?: string | null;
};

export type AppliedPromo = {
  code: string;
  kind: "percent" | "fixed";
  value: number;
};

type CartCtx = {
  items: CartItem[];
  count: number;
  subtotal: number;
  discount: number;
  total: number;
  promo: AppliedPromo | null;
  add: (item: Omit<CartItem, "quantity" | "key">) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  applyPromo: (promo: AppliedPromo) => void;
  removePromo: () => void;
};

const Ctx = createContext<CartCtx | null>(null);
const KEY = "cloud-cafe-cart-v2";
const PROMO_KEY = "cloud-cafe-promo";

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [promo, setPromo] = useState<AppliedPromo | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setItems(JSON.parse(raw));
      const rawPromo = localStorage.getItem(PROMO_KEY);
      if (rawPromo) setPromo(JSON.parse(rawPromo));
    } catch {
      /* ignore */
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) {
      localStorage.setItem(KEY, JSON.stringify(items));
      if (promo) {
        localStorage.setItem(PROMO_KEY, JSON.stringify(promo));
      } else {
        localStorage.removeItem(PROMO_KEY);
      }
    }
  }, [items, promo, loaded]);

  const value = useMemo<CartCtx>(() => {
    const subtotal = items.reduce((s, i) => s + i.quantity * i.price, 0);
    let discount = 0;
    if (promo && subtotal > 0) {
      if (promo.kind === "percent") {
        discount = Math.round((subtotal * promo.value) / 100);
      } else {
        discount = Math.min(promo.value, subtotal);
      }
    }
    const total = Math.max(0, subtotal - discount);

    return {
      items,
      count: items.reduce((s, i) => s + i.quantity, 0),
      subtotal,
      discount,
      total,
      promo,
      add: (item) =>
        setItems((prev) => {
          const key = `${item.productId}:${item.optionId ?? ""}:${item.notes ?? ""}`;
          const found = prev.find((p) => p.key === key);
          if (found) return prev.map((p) => (p.key === key ? { ...p, quantity: Math.min(p.quantity + 1, 50) } : p));
          return [...prev, { ...item, key, quantity: 1 }];
        }),
      setQty: (key, qty) =>
        setItems((prev) =>
          qty <= 0
            ? prev.filter((p) => p.key !== key)
            : prev.map((p) => (p.key === key ? { ...p, quantity: Math.min(qty, 50) } : p)),
        ),
      remove: (key) => setItems((prev) => prev.filter((p) => p.key !== key)),
      clear: () => {
        setItems([]);
        setPromo(null);
      },
      applyPromo: (p) => setPromo(p),
      removePromo: () => setPromo(null),
    };
  }, [items, promo]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCart must be used within CartProvider");
  return c;
}
