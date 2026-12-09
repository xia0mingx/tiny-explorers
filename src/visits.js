/* visits.js — a privacy-friendly count of app launches, for the owner only.

   Uses GoatCounter (goatcounter.com): no cookies, no personal data, no ads,
   and the count lives on a private dashboard rather than on screen. One hit
   per launch, sent as a tiny image request (no third-party script runs in the
   app). Every path is fail-silent: offline, blocked, or a local dev server
   simply means no hit, and nothing a child sees ever waits on it.

   The service worker ignores cross-origin requests, so the hit is never
   cached or served stale, and a missing network never stalls it.

   Set GOATCOUNTER_CODE to the site code chosen at signup (the "xyz" in
   xyz.goatcounter.com). Empty means counting is off.
*/

export const GOATCOUNTER_CODE = 'tiny-explorer';

/** The hit URL for one launch, or null when counting should not happen. */
export function visitUrl({ code = GOATCOUNTER_CODE, hostname, online = true, rnd = Math.random() } = {}) {
  if (!code || !online) return null;
  // Don't count local testing.
  if (!hostname || hostname === 'localhost' || hostname === '127.0.0.1' || hostname.endsWith('.local')) return null;
  const params = new URLSearchParams({ p: '/', t: 'Tiny Explorers', rnd: String(rnd).slice(2, 10) });
  return `https://${code}.goatcounter.com/count?${params}`;
}

let sent = false;

/** Record one visit for this launch. Safe to call more than once. */
export function countVisit() {
  if (sent) return;
  sent = true;
  try {
    const url = visitUrl({ hostname: location.hostname, online: navigator.onLine !== false });
    if (!url) return;
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onerror = () => {};   // a failed hit is fine: never surface it
    img.src = url;
  } catch { /* counting must never break the app */ }
}
