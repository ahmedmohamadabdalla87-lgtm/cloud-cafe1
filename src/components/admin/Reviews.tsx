import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2, Plus, Star } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { AdminCard, F } from "./shared";
import { ConfirmDelete } from "./ConfirmDelete";
import { BranchPicker } from "./BranchPicker";

export function AdminReviews() {
  const qc = useQueryClient();
  const [branchId, setBranchId] = useState("");
  const [author, setAuthor] = useState("");
  const [body, setBody] = useState("");
  const [rating, setRating] = useState(5);

  const { data = [], isLoading } = useQuery({
    queryKey: ["admin", "reviews", branchId],
    enabled: Boolean(branchId),
    queryFn: async () => {
      const { data, error } = await (supabase.from("reviews") as any)
        .select("*")
        .eq("branch_id", branchId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin", "reviews"] });
    qc.invalidateQueries({ queryKey: ["reviews"] });
  };

  async function add() {
    if (!branchId) return toast.error("اختر الفرع أولاً");
    if (!author.trim() || !body.trim()) return toast.error("الاسم والتعليق مطلوبان");
    const { error } = await (supabase.from("reviews") as any).insert({
      branch_id: branchId,
      author: author.trim(),
      body: body.trim(),
      rating,
    });
    if (error) return toast.error("تعذر الإضافة");
    setAuthor(""); setBody(""); setRating(5);
    toast.success("تمت إضافة التقييم");
    refresh();
  }

  return (
    <div className="space-y-6">
      <AdminCard title="إضافة تقييم حقيقي">
        <BranchPicker value={branchId} onChange={setBranchId} />
        <div className="grid gap-3 md:grid-cols-[1fr_auto]">
          <F label="اسم صاحب التقييم"><Input value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={60} /></F>
          <F label="التقييم">
            <div className="flex h-10 items-center gap-1">
              {[1, 2, 3, 4, 5].map((i) => (
                <button key={i} type="button" onClick={() => setRating(i)} aria-label={`${i}`}>
                  <Star className={`h-6 w-6 ${i <= rating ? "fill-warning text-warning" : "text-border"}`} />
                </button>
              ))}
            </div>
          </F>
          <div className="md:col-span-2"><F label="نص التقييم"><Textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={600} /></F></div>
        </div>
        <Button className="mt-4" onClick={add} disabled={!branchId}><Plus /> إضافة</Button>
      </AdminCard>
      <AdminCard title={`التقييمات (${data.length})`}>
        {isLoading ? (
          <Loader2 className="mx-auto animate-spin text-sky" />
        ) : data.length === 0 ? (
          <p className="py-6 text-center text-muted-foreground">لا توجد تقييمات لهذا الفرع بعد.</p>
        ) : (
          <div className="space-y-3">
            {data.map((r) => (
              <div key={r.id} className="flex items-start justify-between gap-3 rounded-2xl border border-border p-4">
                <div className="min-w-0">
                  <p className="font-semibold text-deep">{r.author} <span className="text-warning">{"★".repeat(r.rating)}</span></p>
                  <p className="text-sm text-muted-foreground">{r.body}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Switch checked={r.is_visible} onCheckedChange={async (v) => { await supabase.from("reviews").update({ is_visible: v }).eq("id", r.id); refresh(); }} />
                  <ConfirmDelete onConfirm={async () => { await supabase.from("reviews").delete().eq("id", r.id); refresh(); }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </AdminCard>
    </div>
  );
}
