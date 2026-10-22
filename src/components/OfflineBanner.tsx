import { useOnline } from "@/hooks/use-online";
import { WifiOff } from "lucide-react";

export function OfflineBanner() {
  const isOnline = useOnline();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-md rounded-xl bg-amber-500/95 px-4 py-3 text-white shadow-2xl backdrop-blur transition-all">
      <div className="flex items-center gap-3">
        <WifiOff className="h-5 w-5 shrink-0 animate-pulse text-amber-100" />
        <div className="text-xs sm:text-sm">
          <p className="font-bold">أنت تتصفح بدون اتصال بالإنترنت</p>
          <p className="opacity-90">يمكنك مشاهدة القائمة والأسعار، ويلزم الاتصال لإتمام طلبك.</p>
        </div>
      </div>
    </div>
  );
}
