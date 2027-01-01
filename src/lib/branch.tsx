import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { listPublicBranches } from "./branches.functions";

export type PublicBranch = {
  id: string;
  name: string;
  code: string;
  address: string;
  phone: string;
  whatsapp: string;
  opening_hours: string;
  is_main: boolean;
  orders_enabled: boolean;
  theme_primary?: string | null;
  theme_deep?: string | null;
  theme_accent?: string | null;
  theme_bg?: string | null;
  hero_image_url?: string | null;
};

type BranchCtx = {
  branches: PublicBranch[];
  branch: PublicBranch | null;
  branchId: string | null;
  setBranchId: (id: string) => void;
  isLoading: boolean;
  needsChoice: boolean;
  dismissChoice: () => void;
};

const STORAGE_KEY = "cloud-selected-branch";
const CACHE_KEY = "cloud-selected-branch-cache";
const THEME_CACHE_KEY = "cloud-branch-theme-vars";

function buildThemeVars(branch: PublicBranch): Record<string, string> {
  const vars: Record<string, string> = {};
  const p = branch.theme_primary;
  const d = branch.theme_deep;
  const a = branch.theme_accent;
  const bg = branch.theme_bg;

  if (p) {
    vars["--sky"] = p;
    vars["--sky-soft"] = `color-mix(in srgb, ${p} 16%, white)`;
    vars["--secondary"] = `color-mix(in srgb, ${p} 16%, white)`;
    vars["--ring"] = p;
  }
  if (d) {
    vars["--deep"] = d;
    vars["--primary"] = d;
    vars["--gradient-deep"] = `linear-gradient(135deg, ${d} 0%, color-mix(in srgb, ${d} 78%, ${p || d}) 100%)`;
  }
  if (a) {
    vars["--coffee"] = a;
    vars["--coffee-soft"] = `color-mix(in srgb, ${a} 14%, white)`;
    vars["--accent"] = `color-mix(in srgb, ${a} 14%, white)`;
  }
  if (bg) {
    vars["--background"] = bg;
    vars["--muted"] = `color-mix(in srgb, ${bg} 92%, ${d || "#000000"})`;
    vars["--border"] = `color-mix(in srgb, ${bg} 85%, ${d || "#000000"})`;
    vars["--gradient-sky"] = `linear-gradient(180deg, color-mix(in srgb, ${p || bg} 22%, ${bg}) 0%, ${bg} 100%)`;
  } else if (p) {
    const tintedBg = `color-mix(in srgb, ${p} 8%, white)`;
    vars["--background"] = tintedBg;
    vars["--muted"] = `color-mix(in srgb, ${p} 12%, white)`;
    vars["--border"] = `color-mix(in srgb, ${p} 22%, white)`;
    vars["--gradient-sky"] = `linear-gradient(180deg, color-mix(in srgb, ${p} 24%, white) 0%, ${tintedBg} 100%)`;
  }
  return vars;
}

function saveBranchCache(branch: PublicBranch | null) {
  try {
    if (!branch) {
      localStorage.removeItem(CACHE_KEY);
      localStorage.removeItem(THEME_CACHE_KEY);
      return;
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(branch));
    localStorage.setItem(THEME_CACHE_KEY, JSON.stringify(buildThemeVars(branch)));
  } catch {}
}

function readBranchCache(): PublicBranch | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PublicBranch;
    return parsed && typeof parsed.id === "string" ? parsed : null;
  } catch {
    return null;
  }
}

const Context = createContext<BranchCtx>({
  branches: [],
  branch: null,
  branchId: null,
  setBranchId: () => {},
  isLoading: true,
  needsChoice: false,
  dismissChoice: () => {},
});

export function BranchProvider({ children }: { children: ReactNode }) {
  const fetchBranches = useServerFn(listPublicBranches);
  const { data: branches = [], isLoading } = useQuery({
    queryKey: ["public", "branches"],
    queryFn: () => fetchBranches() as Promise<PublicBranch[]>,
    refetchInterval: 15_000,
    staleTime: 10_000,
  });

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cachedBranch, setCachedBranch] = useState<PublicBranch | null>(null);
  const [needsChoice, setNeedsChoice] = useState(false);

  // استعادة آخر فرع محفوظ فوراً قبل وصول رد الخادم
  useEffect(() => {
    const cached = readBranchCache();
    if (cached) {
      setCachedBranch(cached);
      setSelectedId((prev) => prev ?? cached.id);
    }
  }, []);

  useEffect(() => {
    if (branches.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("branch");
    if (fromUrl) {
      const matched = branches.find((b) => b.id === fromUrl || b.code.toLowerCase() === fromUrl.toLowerCase());
      if (matched) {
        setSelectedId(matched.id);
        localStorage.setItem(STORAGE_KEY, matched.id);
        saveBranchCache(matched);
        setCachedBranch(matched);
        setNeedsChoice(false);
        return;
      }
    }
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const savedBranch = branches.find((b) => b.id === saved);
      if (savedBranch) {
        setSelectedId(savedBranch.id);
        saveBranchCache(savedBranch);
        setCachedBranch(savedBranch);
        setNeedsChoice(false);
        return;
      }
    }
    const def = branches.find((b) => b.is_main) ?? branches[0];
    if (def) {
      setSelectedId(def.id);
      saveBranchCache(def);
      setCachedBranch(def);
    }
    if (branches.length > 1) {
      setNeedsChoice(true);
    }
  }, [branches]);

  function setBranchId(id: string) {
    const target = branches.find((b) => b.id === id);
    if (!target) return;
    setSelectedId(id);
    localStorage.setItem(STORAGE_KEY, id);
    saveBranchCache(target);
    setCachedBranch(target);
    setNeedsChoice(false);
  }

  function dismissChoice() {
    if (selectedId) {
      localStorage.setItem(STORAGE_KEY, selectedId);
      const target = branches.find((b) => b.id === selectedId);
      if (target) {
        saveBranchCache(target);
        setCachedBranch(target);
      }
    }
    setNeedsChoice(false);
  }

  const branch = useMemo(
    () =>
      branches.find((b) => b.id === selectedId) ??
      branches.find((b) => b.is_main) ??
      branches[0] ??
      cachedBranch ??
      null,
    [branches, selectedId, cachedBranch],
  );

  return (
    <Context.Provider
      value={{
        branches,
        branch,
        branchId: branch?.id ?? null,
        setBranchId,
        isLoading: isLoading && !cachedBranch,
        needsChoice,
        dismissChoice,
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function useBranch() {
  return useContext(Context);
}
