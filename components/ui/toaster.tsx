"use client";

import { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, XCircle, Info, AlertTriangle, X } from "lucide-react";
import { useToastStore, type Toast, type ToastType } from "@/store/toastStore";
import { cn } from "@/lib/utils";

const TOAST_STYLES: Record<ToastType, { icon: typeof Info; accent: string; ring: string }> = {
  success: { icon: CheckCircle2, accent: "text-neon-green", ring: "border-neon-green/40" },
  error: { icon: XCircle, accent: "text-neon-red", ring: "border-neon-red/40" },
  info: { icon: Info, accent: "text-neon-cyan", ring: "border-neon-cyan/40" },
  warning: { icon: AlertTriangle, accent: "text-neon-gold", ring: "border-neon-gold/40" },
};

function ToastItem({ toast }: { toast: Toast }) {
  const remove = useToastStore((s) => s.remove);
  const { icon: Icon, accent, ring } = TOAST_STYLES[toast.type];

  useEffect(() => {
    const timer = setTimeout(() => remove(toast.id), toast.duration);
    return () => clearTimeout(timer);
  }, [toast.id, toast.duration, remove]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 40, scale: 0.9 }}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
      role="status"
      aria-live="polite"
      className={cn(
        "pointer-events-auto flex items-start gap-3 w-80 max-w-[90vw] rounded-xl border bg-game-card/95 backdrop-blur-xl p-4 shadow-2xl",
        ring
      )}
    >
      <Icon className={cn("w-5 h-5 mt-0.5 shrink-0", accent)} />
      <div className="flex-1 min-w-0">
        {toast.title && <p className="text-sm font-bold text-white">{toast.title}</p>}
        <p className="text-sm text-white/80 break-words">{toast.message}</p>
      </div>
      <button
        onClick={() => remove(toast.id)}
        className="shrink-0 text-white/40 hover:text-white transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        aria-label="알림 닫기"
      >
        <X className="w-4 h-4" />
      </button>
    </motion.div>
  );
}

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);

  return (
    <div className="fixed top-20 right-4 z-[100] flex flex-col items-end gap-2 pointer-events-none">
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} />
        ))}
      </AnimatePresence>
    </div>
  );
}
