'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

interface AutoRefreshProps {
  /** Interval polling (ms) saat tab aktif. Set 0 untuk hanya refresh saat fokus/kembali ke tab. */
  intervalMs?: number;
  /** Jeda minimal antar refresh otomatis (ms) agar tidak spam server. */
  minCooldownMs?: number;
}

const INTERACTIVE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

export function isUserEditingElement(
  activeTagName: string | null | undefined,
  isContentEditable: boolean,
  hasOpenDialog: boolean,
): boolean {
  if (hasOpenDialog) return true;
  if (isContentEditable) return true;
  return Boolean(activeTagName && INTERACTIVE_TAGS.has(activeTagName.toUpperCase()));
}

function isDocumentEditing(): boolean {
  if (typeof document === 'undefined') return false;
  const active = document.activeElement as HTMLElement | null;
  const hasOpenDialog = Boolean(document.querySelector('[role="dialog"]'));
  return isUserEditingElement(
    active?.tagName,
    Boolean(active?.isContentEditable),
    hasOpenDialog,
  );
}

/**
 * Menyegarkan data Server Component secara otomatis ketika pengguna kembali ke tab,
 * jendela kembali fokus, atau koneksi online kembali
 * (dilewati ketika pengguna sedang mengetik di input/modal).
 * Polling berkala nonaktif secara default (intervalMs = 0) agar tidak membebani server.
 */
export default function AutoRefresh({
  intervalMs = 0,
  minCooldownMs = 10_000,
}: AutoRefreshProps) {
  const router = useRouter();
  const lastRefreshRef = useRef<number>(Date.now());

  useEffect(() => {
    const triggerRefresh = (force = false) => {
      if (typeof document === 'undefined' || document.visibilityState !== 'visible') return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (!force && isDocumentEditing()) return;

      const now = Date.now();
      if (now - lastRefreshRef.current < minCooldownMs) return;
      lastRefreshRef.current = now;
      router.refresh();
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        triggerRefresh(false);
      }
    };
    const onFocus = () => triggerRefresh(false);
    const onOnline = () => triggerRefresh(true);

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onOnline);

    const timer = intervalMs > 0
      ? window.setInterval(() => triggerRefresh(false), intervalMs)
      : null;

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onOnline);
      if (timer !== null) window.clearInterval(timer);
    };
  }, [intervalMs, minCooldownMs, router]);

  return null;
}
