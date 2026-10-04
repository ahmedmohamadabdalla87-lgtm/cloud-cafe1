import { Plus, Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { formatPrice, type Product } from "@/lib/site";
import { ImagePlaceholder } from "./ui";

export function ProductCard({ product, currency }: { product: Product; currency: string }) {
  const { add } = useCart();
  const unavailable = !product.is_available;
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
        <h3 className="text-lg font-semibold text-deep">{product.name}</h3>
        {product.description && <p className="line-clamp-2 text-sm text-muted-foreground">{product.description}</p>}
        <div className="mt-auto flex items-center justify-between gap-3 pt-3">
          <span className="text-lg font-bold text-coffee">{formatPrice(product.price, currency)}</span>
          <Button
            size="sm"
            disabled={unavailable}
            onClick={() => {
              add({ productId: product.id, optionId: null, optionName: null, name: product.name, price: Number(product.price), imageUrl: product.image_url });
              toast.success("تمت إضافة المنتج إلى السلة");
            }}
          >
            <Plus /> أضف للسلة
          </Button>
        </div>
      </div>
    </article>
  );
}
