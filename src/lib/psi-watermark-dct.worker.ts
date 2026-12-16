// ═══════════════════════════════════════════════════════════════════════
// APEX PSI — DCT watermark detection worker (EU Fix 2, 2026-12-16).
//
// Runs the psi.dct-qim-v2 detector OFF the main thread. Before this fix,
// verifyInBandCredentials() awaited detectDctWatermarkInBlob() inline, so
// the staged scale × offset search executed as one long synchronous task
// on the UI thread and the page froze on real-size photos.
//
// The worker imports the SAME detector from psi-watermark-dct.ts — there
// is no second implementation to drift. That module's rescale() and
// blobToImageData() are realm-agnostic (OffscreenCanvas when `document`
// is undefined), so the bytes-to-verdict path is identical here.
//
// Protocol:  in  { id, blob, delta }
//            out { id, ok: true, result } | { id, ok: false, error }
// ═══════════════════════════════════════════════════════════════════════

import {
  blobToImageData,
  detectDctWatermarkInImageData,
  DEFAULT_DELTA,
  Wm2Detection,
} from "./psi-watermark-dct";

export interface WmDetectRequest {
  id: number;
  blob: Blob;
  delta?: number;
}

export type WmDetectResponse =
  | { id: number; ok: true; result: Wm2Detection }
  | { id: number; ok: false; error: string };

const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<WmDetectRequest>) => void) | null;
  postMessage: (msg: WmDetectResponse) => void;
};

ctx.onmessage = async (e: MessageEvent<WmDetectRequest>) => {
  const { id, blob, delta } = e.data;
  try {
    const img = await blobToImageData(blob);
    const result = detectDctWatermarkInImageData(img, delta ?? DEFAULT_DELTA);
    ctx.postMessage({ id, ok: true, result });
  } catch (err) {
    ctx.postMessage({
      id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
