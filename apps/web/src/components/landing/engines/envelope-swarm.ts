/**
 * Draws a word as a swarm of small envelopes that scatter from the pointer
 * and drift back into place. Framework-free; call stop() to clean up.
 */
export interface SwarmOptions {
  text: string;
  /** Roughly how many envelopes fit across the word. */
  step: number;
  /** [fill, line] colour pairs for the envelope sprites. */
  colors: Array<[string, string]>;
  /** Extra envelopes scattered around the word. */
  strays: number;
  place: (w: number, h: number) => { cx: number; cy: number; w: number; h: number; y0?: number };
}

export interface SwarmHandle {
  burst(): void;
  stop(): void;
}

interface Particle {
  tx: number;
  ty: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  f: number;
  z: number;
  ph: number;
  c: number;
}

const FONT = '800 200px Geist, Inter, sans-serif';

export function envelopeSwarm(cv: HTMLCanvasElement, o: SwarmOptions): SwarmHandle {
  const ctx = cv.getContext('2d');
  if (!ctx) return { stop() {}, burst() {} };
  const rm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let W = 0;
  let H = 0;
  let D = 1;
  let ps: Particle[] = [];
  let sprites: HTMLCanvasElement[] = [];
  let ew = 20;
  let raf = 0;
  let on = true;
  let mx = -9999;
  let my = -9999;
  let t = 0;
  let dead = false;

  const build = () => {
    W = cv.clientWidth;
    H = cv.clientHeight;
    if (!W || !H) return;
    D = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * D;
    cv.height = H * D;
    const b = o.place(W, H);
    const off = document.createElement('canvas');
    off.width = W;
    off.height = H;
    const c = off.getContext('2d', { willReadFrequently: true })!;
    c.font = FONT;
    const m = c.measureText(o.text);
    const mw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
    const mh = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    const k = Math.min(b.w / mw, b.h / mh);
    c.font = FONT.replace('200px', `${200 * k}px`);
    c.fillText(
      o.text,
      b.cx - (mw * k) / 2 + m.actualBoundingBoxLeft * k,
      b.cy + (mh * k) / 2 - m.actualBoundingBoxDescent * k,
    );
    const d = c.getImageData(0, 0, W, H).data;
    const s = Math.max(5, (mw * k) / (W < 700 ? o.step * 0.72 : o.step));
    const pts: Array<[number, number]> = [];
    for (let y = s / 2, r = 0; y < H; y += s * 0.8, r++) {
      for (let x = ((r % 2) * s) / 2; x < W; x += s) {
        if (d[((y | 0) * W + (x | 0)) * 4 + 3]! > 120) pts.push([x, y]);
      }
    }
    const y0 = b.y0 ?? 0;
    for (let i = 0; i < o.strays; i++) {
      pts.push([b.cx - b.w * 0.5 + Math.random() * b.w * 1.1, y0 + Math.random() * (H - y0)]);
    }
    ew = s * 1.5;
    const eh = ew * 0.7;
    sprites = o.colors.map(([bg, ln]) => {
      const e = document.createElement('canvas');
      e.width = ew * D * 1.3;
      e.height = eh * D * 1.3;
      const g = e.getContext('2d')!;
      g.scale(D * 1.3, D * 1.3);
      g.fillStyle = bg;
      g.fillRect(0, 0, ew, eh);
      g.strokeStyle = ln;
      g.lineWidth = Math.max(0.8, ew * 0.055);
      g.strokeRect(0, 0, ew, eh);
      g.beginPath();
      g.moveTo(ew * 0.06, eh * 0.1);
      g.lineTo(ew / 2, eh * 0.62);
      g.lineTo(ew * 0.94, eh * 0.1);
      g.stroke();
      return e;
    });
    ps = pts.map(([x, y]) => ({
      tx: x,
      ty: y,
      x,
      y,
      vx: 0,
      vy: 0,
      a: (Math.random() - 0.5) * 0.9,
      f: 0,
      z: 0.85 + Math.random() * 0.35,
      ph: Math.random() * 6.3,
      c: (Math.random() * sprites.length) | 0,
    }));
    draw();
  };

  const draw = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    const eh = ew * 0.7;
    for (const p of ps) {
      const q = p.a + p.vx * 0.02;
      const sx = Math.cos(p.f) * p.z;
      const cs = Math.cos(q);
      const sn = Math.sin(q);
      ctx.setTransform(D * cs * sx, D * sn * sx, -D * sn * p.z, D * cs * p.z, D * p.x, D * p.y);
      ctx.drawImage(sprites[p.c]!, -ew / 2, -eh / 2, ew, eh);
    }
  };

  const step = () => {
    raf = 0;
    if (dead || !on || rm.matches) return;
    t += 0.016;
    const R = Math.max(70, Math.min(150, W * 0.1));
    for (const p of ps) {
      const dx = p.x - mx;
      const dy = p.y - my;
      const d2 = dx * dx + dy * dy;
      if (d2 < R * R) {
        const dist = Math.sqrt(d2) || 1;
        const u = (1 - dist / R) * 5;
        p.vx += (dx / dist) * u;
        p.vy += (dy / dist) * u;
      }
      p.vx = (p.vx + (p.tx + Math.sin(t + p.ph) * 2 - p.x) * 0.022) * 0.88;
      p.vy = (p.vy + (p.ty + Math.cos(t * 0.8 + p.ph) * 2 - p.y) * 0.022) * 0.88;
      p.x += p.vx;
      p.y += p.vy;
      p.f = p.f * 0.95 + Math.min(0.5, (Math.abs(p.vx) + Math.abs(p.vy)) * 0.02);
    }
    draw();
    raf = requestAnimationFrame(step);
  };

  const go = () => {
    if (!raf && !dead && on && !rm.matches) raf = requestAnimationFrame(step);
  };
  const burst = () => {
    if (rm.matches) return;
    for (const p of ps) {
      const a = Math.random() * 6.3;
      const v = 20 + Math.random() * 90;
      p.vx += Math.cos(a) * v;
      p.vy += Math.sin(a) * v;
    }
    go();
  };
  const move = (e: PointerEvent) => {
    const r = cv.getBoundingClientRect();
    mx = ((e.clientX - r.left) * W) / (r.width || 1);
    my = ((e.clientY - r.top) * H) / (r.height || 1);
  };
  const leave = () => {
    mx = my = -9999;
  };
  const motionChange = () => {
    if (rm.matches) {
      for (const p of ps) {
        p.x = p.tx;
        p.y = p.ty;
        p.vx = p.vy = p.f = 0;
      }
      draw();
    } else go();
  };

  const host = cv.parentElement ?? cv;
  host.addEventListener('pointermove', move);
  host.addEventListener('pointerleave', leave);
  rm.addEventListener('change', motionChange);

  let seen = false;
  const io = new IntersectionObserver((es) => {
    on = es[es.length - 1]!.isIntersecting;
    if (on) {
      if (!seen) {
        seen = true;
        burst();
      }
      go();
    }
  });
  const ro = new ResizeObserver(() => {
    if (cv.clientWidth !== W || cv.clientHeight !== H) build();
  });
  build();
  io.observe(cv);
  ro.observe(cv);
  document.fonts?.ready.then(() => !dead && build()).catch(() => {});

  return {
    burst,
    stop() {
      dead = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerleave', leave);
      rm.removeEventListener('change', motionChange);
    },
  };
}
