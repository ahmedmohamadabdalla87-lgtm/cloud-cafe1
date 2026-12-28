import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowDown, ArrowUp, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { GalleryItem } from "@/lib/site";
import { AdminCard, uploadMedia } from "./shared";
import { ConfirmDelete } from "./ConfirmDelete";
import { BranchPicker } from "./BranchPicker";

export function AdminGallery() {
  const qc = useQueryClient();
  const [branchId, setBranchId] = useState("");
  const [busy, setBusy] = useState(false);

  const { data = [], isLoading } = useQuery({
    queryKey: ["admin", "gallery", branchId],
    enabled: Boolean(branchId),
    queryFn: async () => {
      const { data, error } = await (supabase.from("gallery") as any)
        .select("*")
        .eq("branch_id", branchId)
        .order("sort_order");
      if (error) throw error;
      return (data ?? []) as GalleryItem[];
    },
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin", "gallery"] });
    qc.invalidateQueries({ queryKey: ["gallery"] });
  };

  async function upload(files: FileList | null) {
    if (!files?.length || !branchId) return;
    setBusy(true);
    try {
      let order = data.length;
      for (const f of Array.from(files)) {
        const url = await uploadMedia(f, "gallery");
        const { error } = await (supabase.from("gallery") as any).insert({
          branch_id: branchId,
          image_url: url,
          sort_order: ++order,
        });
        if (error) throw error;
      }
      toast.success("تم رفع الصور");
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "تعذر رفع الصور");
    } finally {
      setBusy(false);
    }
  }

  async function move(i: number, dir: -1 | 1) {
    const a = data[i], b = data[i + dir];
    if (!a || !b) return;
    await supabase.from("gallery").update({ sort_order: b.sort_order }).eq("id", a.id);
    await supabase.from("gallery").update({ sort_order: a.sort_order }).eq("id", b.id);
    refresh();
  }
  async function caption(g: GalleryItem, v: string) {
    if (v === g.caption) return;
    await supabase.from("gallery").update({ caption: v.trim() }).eq("id", g.id);
    refresh();
  }
  async function del(id: string) {
    const { error } = await supabase.from("gallery").delete().eq("id", id);
    if (error) return toast.error("تعذر الحذف");
    refresh();
  }

  return (
    <AdminCard
      title="معرض الصور"
      action={
        <Button asChild disabled={busy || !branchId}>
          <label className="cursor-pointer">
            {busy ? <Loader2 className="animate-spin" /> : <Upload />} رفع صور
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(e) => upload(e.target.files)} />
          </label>
        </Button>
      }
    >
      <BranchPicker value={branchId} onChange={setBranchId} />
      {isLoading ? (
        <Loader2 className="mx-auto animate-spin text-sky" />
      ) : data.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">لا توجد صور لهذا الفرع بعد.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((g, i) => (
            <div key={g.id} className="overflow-hidden rounded-2xl border border-border">
              <img src={g.image_url} alt={g.caption} className="aspect-[4/3] w-full object-cover" loading="lazy" />
              <div className="space-y-2 p-3">
                <Input placeholder="وصف الصورة" defaultValue={g.caption} onBlur={(e) => caption(g, e.target.value)} />
                <div className="flex justify-between">
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" disabled={i === 0} onClick={() => move(i, -1)} aria-label="تقديم"><ArrowUp /></Button>
                    <Button size="icon" variant="ghost" disabled={i === data.length - 1} onClick={() => move(i, 1)} aria-label="تأخير"><ArrowDown /></Button>
                  </div>
                  <ConfirmDelete onConfirm={() => del(g.id)} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminCard>
  );
}
