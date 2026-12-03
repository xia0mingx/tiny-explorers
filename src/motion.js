/* motion.js — the app's shared motion vocabulary.

   Everything here follows the same two rules (Apple's "Designing Fluid
   Interfaces", WWDC 2018):

   1. Springs, not fixed-duration tweens, for anything a finger touches. A
      spring starts from wherever the thing is right now and carries the
      finger's velocity, so it can be grabbed and redirected mid-flight.
      Parameters are Apple's two designer-facing ones: `damping` (1 = no
      overshoot, lower = bouncier) and `response` (seconds to get there).
   2. Only `transform` and `opacity` ever animate, so every frame stays on
      the compositor and a busy main thread can't make it stutter.

   Reduced Motion swaps movement for a plain cross-fade rather than removing
   feedback altogether. */

/** True when the device asks for less motion. Read live, not cached, so
 *  flipping the iPad setting takes effect without a reload. */
export const reducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/* The same springs the stylesheet uses (--ease-spring / --ease-bounce),
   sampled into CSS linear() curves so the Web Animations API can play them
   off the main thread. Both settle in ~600ms. */
export const SPRING = {
  // damping 1.0, response 0.4: graceful, no overshoot. The default.
  smooth: 'linear(0, 0.06, 0.186, 0.329, 0.466, 0.584, 0.682, 0.76, 0.821, 0.868, 0.903, 0.929, 0.949, 0.963, 0.973, 0.981, 0.986, 0.99, 0.993, 0.995, 0.997, 0.998, 0.998, 0.999, 1)',
  // damping 0.8, response 0.4: a little life, for things that were thrown.
  gentle: 'linear(0, 0.062, 0.202, 0.366, 0.526, 0.664, 0.776, 0.861, 0.922, 0.964, 0.99, 1.005, 1.012, 1.015, 1.015, 1.013, 1.01, 1.008, 1.006, 1.004, 1.002, 1.001, 1.001, 1, 1)',
};
const SUPPORTS_LINEAR = (() => {
  try { return CSS.supports('transition-timing-function', 'linear(0, 1)'); } catch { return false; }
})();
const easing = (name) => (SUPPORTS_LINEAR ? SPRING[name] : 'cubic-bezier(.25, .9, .3, 1)');

/**
 * Bring a freshly rendered screen in, anchored to where it came from.
 *
 * `origin` is the on-screen point the navigation started at (the card that
 * was tapped), so a game grows out of its own card, and going back shrinks
 * the home screen back down onto that same card: in and out along one path.
 *
 * @param {HTMLElement} node   the persistent screen container (#app)
 * @param {{x:number,y:number}|null} origin  viewport point, or null for centre
 * @param {'in'|'out'} direction  'in' = zooming into something, 'out' = backing out
 */
export function enterScreen(node, origin, direction = 'in') {
  node.getAnimations().forEach((a) => a.cancel());
  if (reducedMotion()) {
    node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
    return;
  }
  const r = node.getBoundingClientRect();
  const ox = origin ? origin.x - r.left : r.width / 2;
  const oy = origin ? origin.y - r.top : r.height / 2;
  node.style.transformOrigin = `${ox}px ${oy}px`;
  const from = direction === 'in' ? 'scale(.9)' : 'scale(1.06)';
  node.animate(
    [{ transform: from, opacity: 0 }, { transform: 'none', opacity: 1 }],
    { duration: 560, easing: easing('smooth') },
  ).finished.then(() => { node.style.transformOrigin = ''; }, () => {});
}

/** Centre of an element in viewport coordinates. */
export function centerOf(node) {
  if (!node?.getBoundingClientRect) return null;
  const r = node.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/**
 * Dismiss an overlay along the path it came in on, then remove it.
 * Input is never locked out: the overlay stops taking taps immediately and
 * whatever the caller does next renders underneath while it fades.
 */
export function dismissOverlay(overlay) {
  if (!overlay || overlay.classList.contains('leaving')) return;
  overlay.classList.add('leaving');
  const done = () => overlay.remove();
  overlay.addEventListener('animationend', (e) => { if (e.target === overlay) done(); });
  setTimeout(done, reducedMotion() ? 260 : 420); // belt and braces if no animation runs
}

/**
 * A 2D spring with Apple's damping/response parameters. X and Y are two
 * independent springs so a diagonal throw settles naturally.
 *
 * Starts from the current position and velocity (px/s in the caller's own
 * units), so handing it the finger's release velocity makes the hand-off
 * from drag to animation seamless.
 */
export function spring2D({ x, y, vx = 0, vy = 0 }, target, { damping = 1, response = 0.4 } = {}) {
  const k = (2 * Math.PI / response) ** 2;      // stiffness (mass = 1)
  const c = (4 * Math.PI * damping) / response; // damping coefficient
  const s = { x, y, vx, vy, done: false };
  s.step = (dt) => {
    // Sub-step so a dropped frame can't make the integration blow up.
    const n = Math.max(1, Math.ceil(dt / (1 / 240)));
    const h = dt / n;
    for (let i = 0; i < n; i += 1) {
      s.vx += (-k * (s.x - target.x) - c * s.vx) * h;
      s.vy += (-k * (s.y - target.y) - c * s.vy) * h;
      s.x += s.vx * h;
      s.y += s.vy * h;
    }
    if (Math.hypot(s.x - target.x, s.y - target.y) < 0.3 && Math.hypot(s.vx, s.vy) < 8) {
      s.x = target.x; s.y = target.y; s.vx = 0; s.vy = 0; s.done = true;
    }
    return s.done;
  };
  return s;
}

/**
 * Release velocity from a short history of pointer samples, in the same
 * units as the samples per second. Uses only the last ~80ms so a drag that
 * paused before letting go doesn't fling.
 */
export function releaseVelocity(samples) {
  if (samples.length < 2) return { vx: 0, vy: 0 };
  const last = samples[samples.length - 1];
  let first = samples[0];
  for (let i = samples.length - 1; i >= 0; i -= 1) {
    if (last.t - samples[i].t > 80) break;
    first = samples[i];
  }
  const dt = (last.t - first.t) / 1000;
  if (dt <= 0) return { vx: 0, vy: 0 };
  return { vx: (last.x - first.x) / dt, vy: (last.y - first.y) / dt };
}
