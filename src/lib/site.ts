import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Settings = Database["public"]["Tables"]["cafe_settings"]["Row"];
export type Category = Database["public"]["Tables"]["categories"]["Row"];
export type Product = Database["public"]["Tables"]["products"]["Row"];
export type BankAccount = Database["public"]["Tables"]["bank_accounts"]["Row"];
export type GalleryItem = Database["public"]["Tables"]["gallery"]["Row"];
export type Review = Database["public"]["Tables"]["reviews"]["Row"];
export type ProductOption = Database["public"]["Tables"]["product_options"]["Row"];
export type OrderStatus = Database["public"]["Enums"]["order_status"];
export type PaymentStatus = Database["public"]["Enums"]["payment_status"];
export type OrderType = Database["public"]["Enums"]["order_type"];

export const DEFAULT_SETTINGS: Settings = {
  id: 1,
  name: "Cloud Café",
  name_ar: "كلاود كافيه",
  hero_title: "لحظتك تبدأ هنا",
  hero_description:
    "كلاود كافيه في شارع النيل بأم درمان — مساحة للاستمتاع بالمشروبات والأطعمة في أجواء مريحة.",
  about_text: "",
  description: "",
  phone: "+249 91 262 0934",
  whatsapp: "",
  address: "شارع النيل، أم درمان، السودان",
  plus_code: "MGXC+F9P",
  maps_url:
    "https://www.google.com/maps/search/?api=1&query=MGXC%2BF9P%2C%20Omdurman%2C%20Sudan",
  rating: 3.6,
  reviews_count: 14,
  opening_hours: "",
  instagram: "",
  facebook: "",
  tiktok: "",
  logo_url: null,
  orders_enabled: true,
  currency: "SDG",
  updated_at: "",
};

function getLocalCache<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(`cloud_cafe_${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function setLocalCache<T>(key: string, data: T) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(`cloud_cafe_${key}`, JSON.stringify(data));
  } catch {}
}

export const settingsQuery = queryOptions({
  queryKey: ["settings"],
  queryFn: async () => {
    try {
      const { data, error } = await supabase.from("cafe_settings").select("*").eq("id", 1).maybeSingle();
      if (error) throw error;
      const res = data ?? DEFAULT_SETTINGS;
      setLocalCache("settings", res);
      return res;
    } catch {
      const cached = getLocalCache<Settings | null>("settings", null);
      return cached ?? DEFAULT_SETTINGS;
    }
  },
  staleTime: 60_000,
  refetchInterval: 15_000,
  refetchOnWindowFocus: "always",
  refetchOnReconnect: "always",
});

export function branchCategoriesQuery(branchId: string | null) {
  return queryOptions({
    queryKey: ["categories", branchId ?? "default"],
    queryFn: async () => {
      try {
        let q = (supabase.from("categories") as any).select("*").eq("is_active", true).order("sort_order");
        if (branchId) q = q.eq("branch_id", branchId);
        const { data, error } = await q;
        if (error) throw error;
        const res = (data ?? []) as Category[];
        setLocalCache(`categories_${branchId ?? "default"}`, res);
        return res;
      } catch {
        return getLocalCache<Category[]>(`categories_${branchId ?? "default"}`, []);
      }
    },
    staleTime: 60_000,
  });
}

export function branchProductsQuery(branchId: string | null) {
  return queryOptions({
    queryKey: ["products", branchId ?? "default"],
    queryFn: async () => {
      try {
        let q = (supabase.from("products") as any)
          .select("*")
          .eq("is_active", true)
          .order("sort_order")
          .order("created_at");
        if (branchId) q = q.eq("branch_id", branchId);
        const { data, error } = await q;
        if (error) throw error;
        const res = (data ?? []) as Product[];
        setLocalCache(`products_${branchId ?? "default"}`, res);
        return res;
      } catch {
        return getLocalCache<Product[]>(`products_${branchId ?? "default"}`, []);
      }
    },
    staleTime: 60_000,
  });
}

export function branchOptionsQuery(branchId: string | null) {
  return queryOptions({
    queryKey: ["product_options", branchId ?? "default"],
    queryFn: async () => {
      try {
        let q = (supabase.from("product_options") as any)
          .select("*")
          .eq("is_active", true)
          .order("sort_order")
          .order("price");
        if (branchId) q = q.eq("branch_id", branchId);
        const { data, error } = await q;
        if (error) throw error;
        const res = (data ?? []) as ProductOption[];
        setLocalCache(`product_options_${branchId ?? "default"}`, res);
        return res;
      } catch {
        return getLocalCache<ProductOption[]>(`product_options_${branchId ?? "default"}`, []);
      }
    },
    staleTime: 60_000,
  });
}

export function branchBanksQuery(branchId: string | null) {
  return queryOptions({
    queryKey: ["banks", "active", branchId ?? "default"],
    queryFn: async () => {
      try {
        let q = (supabase.from("bank_accounts") as any).select("*").eq("is_active", true).order("sort_order");
        if (branchId) q = q.eq("branch_id", branchId);
        const { data, error } = await q;
        if (error) throw error;
        const res = (data ?? []) as BankAccount[];
        setLocalCache(`banks_${branchId ?? "default"}`, res);
        return res;
      } catch {
        return getLocalCache<BankAccount[]>(`banks_${branchId ?? "default"}`, []);
      }
    },
  });
}

export function branchGalleryQuery(branchId: string | null) {
  return queryOptions({
    queryKey: ["gallery", branchId ?? "default"],
    queryFn: async () => {
      try {
        let q = (supabase.from("gallery") as any).select("*").order("sort_order");
        if (branchId) q = q.eq("branch_id", branchId);
        const { data, error } = await q;
        if (error) throw error;
        const res = (data ?? []) as GalleryItem[];
        setLocalCache(`gallery_${branchId ?? "default"}`, res);
        return res;
      } catch {
        return getLocalCache<GalleryItem[]>(`gallery_${branchId ?? "default"}`, []);
      }
    },
  });
}

export function branchReviewsQuery(branchId: string | null) {
  return queryOptions({
    queryKey: ["reviews", "visible", branchId ?? "default"],
    queryFn: async () => {
      try {
        let q = (supabase.from("reviews") as any)
          .select("*")
          .eq("is_visible", true)
          .order("created_at", { ascending: false });
        if (branchId) q = q.eq("branch_id", branchId);
        const { data, error } = await q;
        if (error) throw error;
        const res = (data ?? []) as Review[];
        setLocalCache(`reviews_${branchId ?? "default"}`, res);
        return res;
      } catch {
        return getLocalCache<Review[]>(`reviews_${branchId ?? "default"}`, []);
      }
    },
  });
}

export const categoriesQuery = branchCategoriesQuery(null);
export const productsQuery = branchProductsQuery(null);
export const optionsQuery = branchOptionsQuery(null);
export const banksQuery = branchBanksQuery(null);
export const galleryQuery = branchGalleryQuery(null);
export const reviewsQuery = branchReviewsQuery(null);

export const ORDER_TYPES_ALLOWED: OrderType[] = ["dine_in", "takeaway"];

export function formatPrice(n: number | string, currency = "SDG") {
  const v = typeof n === "string" ? Number(n) : n;
  const label = currency === "SDG" ? "ج.س" : currency;
  return `${v.toLocaleString("ar-EG", { maximumFractionDigits: 2 })} ${label}`;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: "جديد",
  awaiting_payment: "بانتظار الدفع",
  awaiting_verification: "بانتظار التحقق من الإيصال",
  payment_confirmed: "تم تأكيد الدفع",
  preparing: "قيد التجهيز",
  ready: "جاهز",
  completed: "مكتمل",
  cancelled: "ملغي",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: "غير مدفوع",
  pending_review: "قيد المراجعة",
  confirmed: "مؤكد",
  rejected: "مرفوض",
};

export const ORDER_TYPE_LABELS: Record<OrderType, string> = {
  dine_in: "داخل الكافيه",
  takeaway: "سفري",
  delivery: "توصيل",
};

export function whatsappLink(phone: string, text?: string) {
  const clean = phone.replace(/[^\d]/g, "");
  return text ? `https://wa.me/${clean}?text=${encodeURIComponent(text)}` : `https://wa.me/${clean}`;
}

export function telLink(phone: string) {
  return `tel:${phone.replace(/\s/g, "")}`;
}
