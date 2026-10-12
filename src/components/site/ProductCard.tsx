import { Heart, Plus, SlidersHorizontal, Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { useFavorites } from "@/lib/favorites";
import { useState } from "react";
import { formatPrice, type Product, type ProductOption } from "@/lib/site";
import { cn } from "@/lib/utils";
import { ImagePlaceholder } from "./ui";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const SUGAR_LEVELS = ["بدون سكر", "سكر خفيف", "سكر وسط", "سكر زيادة"] as const;

export function ProductCard({
  product,
  currency,
  options = [],
}: {
  product: Product;
  currency: string;
  options?: ProductOption[];
}) {
  const { add } = useCart();
  const { isFavorite, toggleFavorite } = useFavorites();
  const [sel, setSel] = useState<string | null>(null);
  const [customizing, setCustomizing] = useState(false);
  const [sugar, setSugar] = useState<string>("سكر وسط");
  const [customNote, setCustomNote] = useState("");

  const chosen = options.find((o) => o.id === sel) ?? null;
  const minPrice = options.length ? Math.min(...options.map((o) => Number(o.price))) : Number(product.price);
  const unavailable = !product.is_available;
  const favorited = isFavorite(product.id);

  function doAddToCart(notes?: string) {
    if (options.length && !chosen) {
      toast.error("يرجى اختيار الحجم أولاً");
      return;
    }
    add({
      productId: product.id,
      optionId: chosen?.id ?? null,
      optionName: chosen?.name ?? null,
      name: product.name,
      price: Number(chosen?.price ?? product.price),
      imageUrl: product.image_url,
      notes: notes || null,
    });
    toast.success("تمت إضافة المنتج إلى السلة");
    setCustomizing(false);
    setCustomNote("");
  }

  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-soft transition hover:-translate-y-1 hover:shadow-float">
      <div className="relative aspect-[4/3] overflow-hidden bg-sky-soft">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <ImagePlaceholder label="" className="h-full rounded-none border-0" />
        )}

        {/* زر التفضيل */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleFavorite(product.id, product.name);
          }}
          aria-label={favorited ? "إزالة من المفضلة" : "إضافة للمفضلة"}
          className="absolute top-3 left-3 z-10 grid h-9 w-9 place-items-center rounded-full bg-card/90 text-foreground backdrop-blur transition hover:scale-110 shadow-sm"
        >
          <Heart
            className={cn(
              "h-5 w-5 transition-colors",
              favorited ? "fill-red-500 text-red-500" : "text-muted-foreground hover:text-red-500"
            )}
          />
        </button>

        <div className="absolute top-3 right-3 flex gap-2">
          {product.is_popular && (
            <span className="inline-flex items-center gap-1 rounded-full bg-card/90 px-3 py-1 text-xs font-semibold text-coffee backdrop-blur">
              <Star className="h-3 w-3 fill-current" /> مميز
            </span>
          )}
          {unavailable && (
            <span className="rounded-full bg-deep/85 px-3 py-1 text-xs font-semibold text-deep-foreground">غير متوفر</span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-5">
        <h3 className="text-lg font-semibold text-deep dark:text-foreground">{product.name}</h3>
        {product.description && <p className="line-clamp-2 text-sm text-muted-foreground">{product.description}</p>}

        {options.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1" role="radiogroup" aria-label="اختر الحجم">
            {options.map((o) => (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={sel === o.id}
                onClick={() => setSel(o.id)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-semibold transition",
                  sel === o.id
                    ? "border-deep bg-deep text-deep-foreground dark:border-sky dark:bg-sky dark:text-deep"
                    : "border-border hover:bg-secondary"
                )}
              >
                {o.name} · {formatPrice(o.price, currency)}
              </button>
            ))}
          </div>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 pt-3">
          <span className="text-lg font-bold text-coffee">
            {chosen
              ? formatPrice(chosen.price, currency)
              : options.length
              ? `يبدأ من ${formatPrice(minPrice, currency)}`
              : formatPrice(product.price, currency)}
          </span>

          <div className="flex items-center gap-1.5">
            <Button
              size="icon"
              variant="outline"
              className="h-9 w-9 rounded-full"
              title="تخصيص المشروب والإضافات"
              disabled={unavailable}
              onClick={() => {
                if (options.length && !chosen) {
                  toast.error("يرجى اختيار الحجم أولاً");
                  return;
                }
                setCustomizing(true);
              }}
            >
              <SlidersHorizontal className="h-4 w-4" />
            </Button>

            <Button
              size="sm"
              disabled={unavailable}
              onClick={() => doAddToCart()}
            >
              <Plus /> أضف
            </Button>
          </div>
        </div>
      </div>

      {/* نافذة تخصيص المشروب */}
      <Dialog open={customizing} onOpenChange={setCustomizing}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>تخصيص: {product.name}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>مستوى السكر</Label>
              <div className="flex flex-wrap gap-2">
                {SUGAR_LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSugar(lvl)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                      sugar === lvl
                        ? "border-deep bg-deep text-deep-foreground dark:border-sky dark:bg-sky dark:text-deep"
                        : "border-border hover:bg-secondary"
                    )}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="custom-notes">إضافات أو ملاحظات خاصة</Label>
              <Input
                id="custom-notes"
                placeholder="مثال: حليب قليل الدسم، ثلج إضافي..."
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setCustomizing(false)}>
              إلغاء
            </Button>
            <Button
              onClick={() => {
                const combined = [sugar, customNote.trim()].filter(Boolean).join(" — ");
                doAddToCart(combined);
              }}
            >
              إضافة بالسلة
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </article>
  );
}
