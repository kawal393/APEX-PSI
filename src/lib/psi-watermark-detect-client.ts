// ═══════════════════════════════════════════════════════════════════════
// APEX PSI — main-thread client for the watermark detection worker
// (EU Fix 2, 2026-12-16).
//
// detectDctWatermarkInBlobAsync() is the drop-in replacement for the
// synchronous detectDctWatermarkInBlob(): same input, same
// Wm2Detection result, but the search runs in psi-watermark-dct.worker
// so verifying a 12 MP photo can no longer freeze the page.
//
// Fallback: if Worker is unavailable (SSR, very old browser, worker
// failed to start), it runs the original synchronous detector — slower,
// still correct. A failed worker request likewise falls back for that
// call rather than failing verification.
// ═══════════════════════════════════════════════════════════════════════

import {
  detectDctWatermarkInBlob,
  DEFAULT_DELTA,
  Wm2Detection,
} from "./psi-watermark-dct";
import type { WmDetectResponse } from "./psi-watermark-dct.worker";
// Vite resolves this import to the bundled worker constructor.
import WmWorker from "./psi-watermark-dct.worker?worker";

let worker: Worker | null = null;
let workerBroken = false;
let nextId = 1;
const pending = new Map<
  number,
  { resolve: (r: Wm2Detection) => void; reject: (e: Error) => void }
>();

function getWorker(): Worker | null {
  if (workerBroken || typeof Worker === "undefined") return null;
  if (worker) return worker;
  try {
    worker = new WmWorker();
    worker.onmessage = (e: MessageEvent<WmDetectResponse>) => {
      const slot = pending.get(e.data.id);
      if (!slot) return;
      pending.delete(e.data.id);
      if (e.data.ok) slot.resolve(e.data.result);
      else slot.reject(new Error((e.data as { error: string }).error));
    };
    worker.onerror = () => {
      // A dead worker must never hang a verification: fail every pending
      // call so each falls back to the synchronous detector.
      workerBroken = true;
      for (const slot of pending.values()) slot.reject(new Error("watermark worker error"));
      pending.clear();
      worker?.terminate();
      worker = null;
    };
    return worker;
  } catch {
    workerBroken = true;
    return null;
  }
}

/**
 * Detect the robust mark in any raster the browser can decode — in a
 * Web Worker whenever one is available.
 */
export async function detectDctWatermarkInBlobAsync(
  blob: Blob,
  delta: number = DEFAULT_DELTA
): Promise<Wm2Detection> {
  const w = getWorker();
  if (!w) return detectDctWatermarkInBlob(blob, delta);
  const id = nextId++;
  try {
    return await new Promise<Wm2Detection>((resolve, reject) => {
      pending.set(id, { resolve, reject });
      w.postMessage({ id, blob, delta });
    });
  } catch {
    return detectDctWatermarkInBlob(blob, delta);
  }
}
