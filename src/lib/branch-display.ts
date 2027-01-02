// نسخة مصغّرة من ما يراه الزبون في الفرع، تُحفظ محلياً ليُعاد رسمها فور فتح الصفحة
// قبل وصول رد الخادم، فلا تظهر النصوص والتقييم الافتراضيان لحظةً ثم يتغيّرا.

export type BranchDisplay = {
  branch_id: string;
  name: string;
  hero_title: string;
  hero_description: string;
  address: string;
  phone: string;
  plus_code: string;
  maps_url: string;
  rating: number;
  reviews_count: number;
  currency: string;
  hero_image_url: string | null;
  logo_url: string | null;
};

const KEY = "cloud-branch-display";
const MAX_BRANCHES_KEPT = 8;

type DisplayMap = Record<string, BranchDisplay>;

function readMap(): DisplayMap {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as DisplayMap) : {};
  } catch {
    return {};
  }
}

function isDisplay(v: unknown): v is BranchDisplay {
  if (!v || typeof v !== "object") return false;
  const d = v as Partial<BranchDisplay>;
  return typeof d.branch_id === "string" && typeof d.hero_title === "string";
}

export function readBranchDisplay(branchId: string | null): BranchDisplay | null {
  if (!branchId) return null;
  const found = readMap()[branchId];
  return isDisplay(found) && found.branch_id === branchId ? found : null;
}

export function saveBranchDisplay(display: BranchDisplay) {
  try {
    const map = readMap();
    map[display.branch_id] = display;
    const keys = Object.keys(map);
    if (keys.length > MAX_BRANCHES_KEPT) {
      for (const k of keys.slice(0, keys.length - MAX_BRANCHES_KEPT)) delete map[k];
    }
    localStorage.setItem(KEY, JSON.stringify(map));
  } catch {}
}

export function clearBranchDisplay() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
