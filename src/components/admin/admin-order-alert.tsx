"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BellRing, Volume2, VolumeX, X, ArrowRight } from "lucide-react";

import { formatPaise } from "@/lib/pricing/money";

type OrderAlertItem = {
  id: string;
  number: string;
  totalPaise: number;
  itemCount: number;
  customerName: string;
  phone: string;
  paidAt: string;
};

const SEEN_STORAGE_KEY = "gm_admin_seen_orders_v1";
const MUTED_STORAGE_KEY = "gm_admin_alert_muted_v1";

function playOrderChime(ctx: AudioContext) {
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 - E5 - G5 - C6

  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = now + idx * 0.11;
    const duration = idx === notes.length - 1 ? 0.35 : 0.16;

    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(0.22, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(start + duration + 0.02);
  });
}

export function AdminOrderAlert() {
  const router = useRouter();
  const pathname = usePathname();
  const [alerts, setAlerts] = React.useState<OrderAlertItem[]>([]);
  const [muted, setMuted] = React.useState(false);
  const [audioUnlocked, setAudioUnlocked] = React.useState(false);

  const audioCtxRef = React.useRef<AudioContext | null>(null);
  const lastSinceRef = React.useRef<string | null>(null);
  const seenIdsRef = React.useRef<Set<string>>(new Set());

  // Load muted preference & seen order IDs
  React.useEffect(() => {
    try {
      setMuted(localStorage.getItem(MUTED_STORAGE_KEY) === "1");
      const rawSeen = sessionStorage.getItem(SEEN_STORAGE_KEY);
      if (rawSeen) {
        const parsed = JSON.parse(rawSeen);
        if (Array.isArray(parsed)) {
          seenIdsRef.current = new Set(parsed.slice(-50));
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const ensureAudioContext = React.useCallback((): AudioContext | null => {
    if (typeof window === "undefined") return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === "suspended") {
      audioCtxRef.current.resume().catch(() => {});
    }
    if (audioCtxRef.current.state === "running") {
      setAudioUnlocked(true);
    }
    return audioCtxRef.current;
  }, []);

  // Unlock Web Audio on first user interaction anywhere in the admin panel
  React.useEffect(() => {
    const unlock = () => {
      const ctx = ensureAudioContext();
      if (ctx) setAudioUnlocked(true);
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [ensureAudioContext]);

  const triggerChime = React.useCallback(() => {
    if (muted) return;
    const ctx = ensureAudioContext();
    if (!ctx) return;
    try {
      if (ctx.state === "suspended") {
        ctx.resume().then(() => playOrderChime(ctx)).catch(() => {});
      } else {
        playOrderChime(ctx);
      }
    } catch {
      // ignore audio errors
    }
  }, [muted, ensureAudioContext]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    try {
      localStorage.setItem(MUTED_STORAGE_KEY, next ? "1" : "0");
    } catch {}
    if (!next) {
      const ctx = ensureAudioContext();
      if (ctx) {
        try {
          playOrderChime(ctx);
        } catch {}
      }
    }
  };

  // Poll for newly placed/paid orders
  React.useEffect(() => {
    let active = true;

    async function checkNewOrders() {
      try {
        const qs = lastSinceRef.current
          ? `?since=${encodeURIComponent(lastSinceRef.current)}`
          : "";
        const res = await fetch(`/api/admin/orders/alerts${qs}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = await res.json();
        if (!active || !json?.ok || !json?.data) return;

        const { serverTime, orders } = json.data as {
          serverTime: string;
          orders: OrderAlertItem[];
        };

        lastSinceRef.current = serverTime;

        if (Array.isArray(orders) && orders.length > 0) {
          const fresh = orders.filter((o) => !seenIdsRef.current.has(o.id));
          if (fresh.length > 0) {
            fresh.forEach((o) => seenIdsRef.current.add(o.id));
            try {
              sessionStorage.setItem(
                SEEN_STORAGE_KEY,
                JSON.stringify(Array.from(seenIdsRef.current).slice(-50)),
              );
            } catch {}

            setAlerts((prev) => [...fresh, ...prev].slice(0, 5));
            triggerChime();

            window.dispatchEvent(new CustomEvent("gm:new-order", { detail: fresh }));
            router.refresh();
          }
        }
      } catch {
        // ignore transient network errors during polling
      }
    }

    checkNewOrders();
    const interval = setInterval(checkNewOrders, 8000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") checkNewOrders();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      active = false;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [pathname, router, triggerChime]);

  const dismissAlert = (id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  return (
    <>
      {/* Subtle Sound Status Pill (Bottom-Right) */}
      <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2">
        <button
          type="button"
          onClick={toggleMute}
          title={muted ? "Unmute new order sound alerts" : "Mute new order sound alerts"}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold text-ink shadow-md hover:border-gold transition-colors cursor-pointer"
        >
          {muted ? (
            <>
              <VolumeX className="size-3.5 text-muted" />
              <span className="text-muted">Order Sound Muted</span>
            </>
          ) : (
            <>
              <Volume2 className="size-3.5 text-green-600" />
              <span>{audioUnlocked ? "Order Alerts Live" : "Tap to Enable Sound"}</span>
            </>
          )}
        </button>
      </div>

      {/* New Order Popup Notifications (Top-Right) */}
      {alerts.length > 0 && (
        <div
          aria-live="assertive"
          className="fixed top-4 right-4 z-50 flex w-[min(92vw,380px)] flex-col gap-3"
        >
          {alerts.map((order) => (
            <div
              key={order.id}
              role="alert"
              className="rounded-xl border-2 border-gold bg-surface p-4 shadow-2xl animate-in slide-in-from-right duration-200"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-100 text-gold-dark">
                    <BellRing className="size-5 animate-bounce" />
                  </span>
                  <div>
                    <p className="text-xs font-black uppercase tracking-wider text-gold-dark">
                      New Order Received!
                    </p>
                    <p className="font-mono text-sm font-bold text-ink">
                      #{order.number}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => dismissAlert(order.id)}
                  aria-label="Dismiss order alert"
                  className="rounded p-1 text-muted hover:bg-page hover:text-ink"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="mt-3 rounded-lg bg-page px-3 py-2 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-ink">{order.customerName}</span>
                  <span className="font-black text-ink text-sm">
                    {formatPaise(order.totalPaise)}
                  </span>
                </div>
                <p className="text-muted">
                  {order.itemCount} {order.itemCount === 1 ? "item" : "items"}
                  {order.phone ? ` · ${order.phone}` : ""}
                </p>
              </div>

              <div className="mt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => dismissAlert(order.id)}
                  className="rounded px-3 py-1.5 text-xs font-semibold text-muted hover:bg-page hover:text-ink"
                >
                  Dismiss
                </button>
                <Link
                  href={`/admin/orders?orderId=${encodeURIComponent(order.id)}`}
                  onClick={() => {
                    dismissAlert(order.id);
                    window.dispatchEvent(new CustomEvent("gm:open-order", { detail: order.id }));
                  }}
                  className="inline-flex items-center gap-1 rounded bg-ink px-3 py-1.5 text-xs font-bold text-white hover:bg-black transition-colors"
                >
                  View Order &amp; Bill
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

