import React, { createContext, useContext, useEffect, useState } from "react";

export type Language = "ar" | "en";

// قاموس الترجمة الشامل لواجهة المستخدم (بدون ترجمة أسماء المنتجات)
export const DICTIONARY: Record<string, string> = {
  // الترويسة والتنقل
  "الرئيسية": "Home",
  "عن كلاود": "About",
  "القائمة": "Menu",
  "المفضلة": "Favorites",
  "الطلبات": "Orders",
  "الدفع": "Payment",
  "معرض الصور": "Gallery",
  "المعرض": "Gallery",
  "الموقع": "Location",
  "تواصل معنا": "Contact Us",
  "تواصل": "Contact",
  "الإدارة": "Admin",
  "اطلب الآن": "Order Now",
  "استكشف القائمة": "Explore Menu",
  "تصفح القائمة": "Browse Menu",

  // بطاقة المنتج والقائمة
  "أضف": "Add",
  "مميز": "Popular",
  "غير متوفر": "Out of Stock",
  "يبدأ من": "Starts at",
  "اختر الحجم": "Select size",
  "يرجى اختيار الحجم أولاً": "Please select size first",
  "تمت إضافة المنتج إلى السلة": "Added to cart successfully",
  "تخصيص": "Customize",
  "ملاحظات": "Notes",
  "تخصيص المشروب والسكر": "Customize drink & sugar",
  "ملاحظات وإضافات خاصة": "Special instructions",
  "مستوى السكر": "Sugar Level",
  "بدون سكر": "No Sugar",
  "سكر خفيف": "Light Sugar",
  "سكر وسط": "Medium Sugar",
  "سكر زيادة": "Extra Sugar",
  "ملاحظات إضافية": "Special Instructions",
  "مثال: ثلج زيادة، حليب قليل الدسم...": "e.g. Extra ice, oat milk...",
  "إلغاء": "Cancel",
  "إضافة للسلة": "Add to Cart",
  "جميع المنتجات": "All Products",
  "بحث في القائمة...": "Search menu...",
  "لا توجد منتجات مطابقة": "No matching products found",
  "جرب البحث بكلمات أخرى": "Try searching with different keywords",
  "رجوع للأقسام": "Back to categories",
  "إضافة للمفضلة": "Add to favorites",
  "إزالة من المفضلة": "Remove from favorites",

  // السلة والدفع
  "سلة الطلبات": "Shopping Cart",
  "السلة": "Cart",
  "السلة فارغة": "Your cart is empty",
  "ابدأ بإضافة منتجات من القائمة.": "Start by adding items from the menu.",
  "كود الخصم": "Promo Code",
  "أدخل كود الخصم": "Enter promo code",
  "تطبيق": "Apply",
  "المجموع الفرعي": "Subtotal",
  "الخصم": "Discount",
  "الإجمالي": "Total",
  "متابعة للدفع": "Proceed to Checkout",
  "تم تطبيق الخصم بنجاح": "Promo code applied successfully",
  "كود الخصم غير صحيح أو غير مفعل": "Invalid or inactive promo code",
  "هذا الكود منتهي الصلاحية": "This promo code has expired",
  "تم استنفاد الحد الأقصى لاستخدام هذا الكود": "Maximum usage reached for this code",
  "تعذر التحقق من الكود": "Could not verify promo code",
  "لقد تم استخدام كود الخصم هذا مسبقاً على هذا الجهاز": "This promo code was already used on this device",

  // المفضلة
  "قائمة المفضلة": "Favorites List",
  "قائمة المفضلة فارغة": "Your favorites list is empty",
  "لم تقم بإضافة أي مشروب أو صنف إلى مفضلتك بعد. تصفح قائمتنا واضغط على رمز القلب لحفظ ما تحب!": "You haven't added any drinks or items to your favorites yet. Browse our menu and tap the heart icon to save what you love!",
  "مشروباتك ومنتجاتك المفضلة، يمكنك طلبها وإضافتها للسلة بضغطة واحدة في أي وقت.": "Your favorite drinks and items, ready to order anytime.",

  // التذييل والصفحات العامة
  "روابط": "Quick Links",
  "جميع الحقوق محفوظة": "All rights reserved",
  "الصفحة غير موجودة": "Page Not Found",
  "العودة للرئيسية": "Back to Home",
  "تعذر تحميل الصفحة": "Failed to load page",
  "إعادة المحاولة": "Try Again",
  "حدث خطأ أو قد تكون غير متصل بالإنترنت.": "An error occurred or you might be offline."
};

interface LanguageContextType {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  dir: "rtl" | "ltr";
  isEn: boolean;
  t: (text: string, fallbackEn?: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>("ar");

  useEffect(() => {
    const saved = (localStorage.getItem("cloud-lang") as Language) || "ar";
    setLangState(saved);
    applyLanguage(saved);
  }, []);

  function applyLanguage(l: Language) {
    document.documentElement.lang = l;
    document.documentElement.dir = l === "ar" ? "rtl" : "ltr";
  }

  function setLang(l: Language) {
    setLangState(l);
    localStorage.setItem("cloud-lang", l);
    applyLanguage(l);
  }

  function toggleLang() {
    const next = lang === "ar" ? "en" : "ar";
    setLang(next);
  }

  // دالة الترجمة الذكية: تترجم كل شيء ما عدا النصوص غير المعرفة في القاموس مثل أسماء المنتجات
  function t(text: string, fallbackEn?: string): string {
    if (lang === "ar") return text;
    if (fallbackEn) return fallbackEn;
    return DICTIONARY[text] || text;
  }

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        dir: lang === "ar" ? "rtl" : "ltr",
        isEn: lang === "en",
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
