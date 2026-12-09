/**
 * Small, dependency-free celebration effects drawn on a temporary canvas.
 *
 * - burst(): a quick spark of particles from a point (e.g. a "Mark paid" button)
 * - confetti(): a fuller shower when a whole group is settled
 *
 * Colours stay inside the palette (emerald, clay, warm gold, neutrals) so the
 * effect feels like part of the app rather than a party popper. Nothing runs
 * for people who prefer reduced motion.
 */

type Shape = 'rect' | 'circle' | 'strip';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  shape: Shape;
  rotation: number;
  spin: number;
  life: number;
  maxLife: number;
  wobble: number;
  /** Frames to wait before moving, for a staggered launch. */
  delay: number;
}

const PALETTE = ['#2f7d5b', '#3f9b72', '#8fd1b0', '#e5c07b', '#d9ae98', '#f1e6de', '#16161a'];
const PALETTE_DARK = ['#2f7d5b', '#3f9b72', '#8fd1b0', '#e5c07b', '#d9ae98', '#eeede9'];

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function palette(): string[] {
  return document.documentElement.dataset.theme === 'dark' ? PALETTE_DARK : PALETTE;
}

const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** Run particles on a full-viewport canvas. It goes inside an open modal dialog so it shows above the backdrop. */
function run(particles: Particle[], gravity: number, drag: number) {
  const canvas = document.createElement('canvas');
  canvas.className = 'celebration-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const host = document.querySelector('dialog[open]') ?? document.body;
  host.appendChild(canvas);

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const resize = () => {
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
  };
  resize();
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }

  let last = performance.now();
  const step = (now: number) => {
    const dt = Math.min(32, now - last) / 16.67;
    last = now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    let alive = 0;
    for (const p of particles) {
      if (p.delay > 0) {
        p.delay -= dt;
        alive++;
        continue;
      }
      p.life += dt;
      if (p.life >= p.maxLife) continue;
      alive++;
      p.vx *= Math.pow(drag, dt);
      p.vy = p.vy * Math.pow(drag, dt) + gravity * dt;
      p.x += (p.vx + Math.sin((p.life + p.wobble) * 0.15) * 0.6) * dt;
      p.y += p.vy * dt;
      p.rotation += p.spin * dt;

      const t = p.life / p.maxLife;
      ctx.globalAlpha = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'strip') {
        // Flip on one axis so strips flutter as they fall.
        ctx.scale(1, Math.cos(p.life * 0.25));
        ctx.fillRect(-p.size / 2, -p.size / 6, p.size, p.size / 3);
      } else {
        ctx.scale(Math.cos(p.life * 0.2), 1);
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
      }
      ctx.restore();
    }

    if (alive > 0) requestAnimationFrame(step);
    else canvas.remove();
  };
  requestAnimationFrame(step);
}

/** A quick spark of particles from a point, e.g. the centre of a button. */
export function burst(x: number, y: number, count = 26) {
  if (prefersReducedMotion()) return;
  const colors = palette();
  const particles: Particle[] = Array.from({ length: count }, () => {
    const angle = rand(0, Math.PI * 2);
    const speed = rand(2.5, 7);
    return {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 2.5,
      size: rand(4, 8),
      color: pick(colors),
      shape: pick<Shape>(['circle', 'rect', 'circle']),
      rotation: rand(0, Math.PI),
      spin: rand(-0.3, 0.3),
      life: 0,
      maxLife: rand(38, 60),
      wobble: rand(0, 100),
      delay: 0,
    };
  });
  run(particles, 0.22, 0.94);
}

/** Burst from the centre of an element. */
export function burstFrom(el: Element | null, count?: number) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  burst(r.left + r.width / 2, r.top + r.height / 2, count);
}

/** A fuller confetti shower from both lower corners, for when a group is settled. */
export function confetti() {
  if (prefersReducedMotion()) return;
  const colors = palette();
  const w = window.innerWidth;
  const h = window.innerHeight;
  const count = Math.round(Math.min(160, Math.max(90, w / 8)));
  const particles: Particle[] = Array.from({ length: count }, (_, i) => {
    const fromLeft = i % 2 === 0;
    const angle = fromLeft ? rand(-Math.PI * 0.42, -Math.PI * 0.2) : rand(-Math.PI * 0.8, -Math.PI * 0.58);
    const speed = rand(13, 22) * Math.min(1.15, Math.max(0.75, h / 900));
    return {
      x: fromLeft ? rand(-10, w * 0.08) : rand(w * 0.92, w + 10),
      y: h + 10,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: rand(6, 11),
      color: pick(colors),
      shape: pick<Shape>(['strip', 'rect', 'strip', 'circle']),
      rotation: rand(0, Math.PI),
      spin: rand(-0.25, 0.25),
      life: 0,
      maxLife: rand(120, 170),
      wobble: rand(0, 100),
      delay: rand(0, 14), // a slightly staggered launch
    };
  });
  run(particles, 0.32, 0.985);
}
