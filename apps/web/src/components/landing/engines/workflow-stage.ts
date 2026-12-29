/**
 * The "how it works" animation: about two thousand envelopes fly in 3D between
 * seven shapes, one per step of a search. Framework-free; call stop() to clean up.
 *
 * The host element holds a full-size <canvas> and a [data-stage] box that marks
 * where the shapes are drawn. The host's --p custom property tracks progress
 * through the current step (0 to 1) for the step list's progress bars.
 */
export interface WorkflowHandle {
  go(step: number): void;
  play(on: boolean): void;
  stop(): void;
}

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;
type Point = [x: number, y: number, colour: number];

interface Particle {
  i: number;
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  a: number;
  sa: number;
  s: number;
  ss: number;
  c: number;
  oc?: number;
  d: number;
  u: number;
  ph: number;
  r: number;
  k: number;
  t: number;
  X: number;
  Y: number;
  Z: number;
  K: number;
  f: number;
  A: number;
}

export const WORKFLOW_STEPS = 7;
const HOLD = 5.4;
const FONT = '800 100px Geist, Inter, sans-serif';
const PI = Math.PI;
/** Seats in the crowd that have moved on. */
const GONE = [1, 4, 6, 9, 11, 14, 15, 18, 20, 23];

// Colour index is smuggled through the red channel: 0 white, 1 yellow, 2 green, 3 grey.
const ink = (g: CanvasRenderingContext2D, k: number) => {
  g.fillStyle = g.strokeStyle = `rgb(${k * 40},0,0)`;
};

const word = (
  g: CanvasRenderingContext2D,
  parts: Array<[string, number]>,
  cx: number,
  cy: number,
  w: number,
  h: number,
) => {
  g.font = FONT;
  const str = parts.map((q) => q[0]).join('');
  const k = Math.min(w / g.measureText(str).width, h / 100) * 100;
  g.font = FONT.replace('100px', `${k}px`);
  g.textBaseline = 'alphabetic';
  let x = cx - g.measureText(str).width / 2;
  for (const [t, c] of parts) {
    ink(g, c);
    g.fillText(t, x, cy + k * 0.3);
    x += g.measureText(t).width;
  }
};

const crowd =
  (gone: boolean): Draw =>
  (g, w, h) => {
    const C = 6;
    const c = Math.min(w / C, h / 4);
    for (let i = 0; i < 24; i++) {
      const x = w / 2 + ((i % C) - 2.5) * c;
      const y = h / 2 + (((i / C) | 0) - 1.5) * c;
      ink(g, gone ? (GONE.includes(i) ? 3 : 2) : 0);
      g.beginPath();
      g.arc(x, y - c * 0.17, c * 0.16, 0, 7);
      g.fill();
      g.beginPath();
      g.arc(x, y + c * 0.36, c * 0.3, PI, 0);
      g.fill();
    }
  };

const grid = (w: number, h: number) => {
  const C = w > 520 ? 5 : 2;
  const R = 10 / C;
  const ew = Math.min((w / C) * 0.86, h / R / 0.82);
  const eh = Math.min(ew * 0.68, (h / R) * 0.8);
  return { C, R, a: ew * 1.16, b: Math.min(h / R, eh * 1.24), ew, eh };
};

const SHAPES: Draw[] = [
  // 1. The company name.
  (g, w, h) => word(g, [['acme', 0]], w / 2, h / 2, w * 0.96, h * 0.8),
  // 2. A wall of pages, a few lines lit where addresses were found.
  (g, w, h) => {
    const C = w > 520 ? 5 : 4;
    const R = 3;
    const a = w / C;
    const b = h / R;
    for (let i = 0; i < C * R; i++) {
      for (let l = 0; l < 6; l++) {
        const pw = a * 0.74;
        const x = ((i % C) + 0.13) * a;
        const y = (((i / C) | 0) + 0.1 + l * 0.14) * b;
        ink(g, (i * 5 + l * 3) % 13 === 4 ? 1 : 0);
        g.fillRect(
          x,
          y,
          pw * (l === 0 ? 0.55 : l === 5 ? 0.7 : 0.85 + ((i + l) % 3) * 0.075),
          b * 0.068,
        );
      }
    }
  },
  // 3. The habit.
  (g, w, h) => {
    word(g, [['first', 0]], w * 0.5, h * 0.27, w * 0.8, h * 0.5);
    word(
      g,
      [
        ['.', 1],
        ['last', 2],
        ['@', 1],
      ],
      w / 2,
      h * 0.73,
      w,
      h * 0.5,
    );
  },
  // 4. The team; 5. who stayed.
  crowd(false),
  crowd(true),
  // 6. Ranked podium.
  (g, w, h) => {
    const c = w / 10;
    for (let i = 0; i < 10; i++) {
      const t = h * (0.2 + i * 0.055);
      const x = (i + 0.5) * c;
      ink(g, i === 0 ? 1 : i < 3 ? 2 : 0);
      g.fillRect(x - c * 0.34, t, c * 0.68, h * 0.98 - t);
      g.beginPath();
      g.arc(x, t - c * 0.42, c * 0.27, 0, 7);
      g.fill();
    }
  },
  // 7. Ten envelopes.
  (g, w, h) => {
    const { C, a, b, ew, eh } = grid(w, h);
    for (let i = 0; i < 10; i++) {
      const x = w / 2 + ((i % C) - (C - 1) / 2) * a - ew / 2;
      const y = h / 2 + (((i / C) | 0) - (10 / C - 1) / 2) * b - eh / 2;
      g.lineWidth = Math.max(4, ew * 0.065);
      ink(g, 0);
      g.strokeRect(x, y, ew, eh);
      ink(g, 1);
      g.beginPath();
      g.moveTo(x + ew * 0.06, y + eh * 0.08);
      g.lineTo(x + ew / 2, y + eh * 0.6);
      g.lineTo(x + ew * 0.94, y + eh * 0.08);
      g.stroke();
    }
  },
];

export function workflowStage(host: HTMLElement, onStep: (step: number) => void): WorkflowHandle {
  const cv = host.querySelector('canvas');
  const box = host.querySelector<HTMLElement>('[data-stage]');
  const ctx = cv?.getContext('2d');
  if (!cv || !ctx || !box) return { go() {}, play() {}, stop() {} };
  const rm = window.matchMedia('(prefers-reduced-motion: reduce)');

  const sprites = (
    [
      ['#FFFFFF', '#0B0F0D'],
      ['#FFE14A', '#0B0F0D'],
      ['#35B98A', '#0B0F0D'],
      ['#6B7670', '#0B0F0D'],
    ] as const
  ).map(([fill, line]) => {
    const e = document.createElement('canvas');
    e.width = 60;
    e.height = 42;
    const g = e.getContext('2d')!;
    g.fillStyle = fill;
    g.fillRect(0, 0, 60, 42);
    g.strokeStyle = line;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(3, 4);
    g.lineTo(30, 26);
    g.lineTo(57, 4);
    g.stroke();
    return e;
  });

  let W = 0;
  let H = 0;
  let D = 1;
  let cx = 0;
  let cy = 0;
  let rw = 1;
  let rh = 1;
  let N = 0;
  let sets: Array<{ pts: Point[]; size: number }> = [];
  let ps: Particle[] = [];
  let order: Particle[] = [];
  let cur = 0;
  let prev = -1;
  let st = 0;
  let T = 0;
  let last = 0;
  let raf = 0;
  let on = false;
  let dead = false;
  let playing = true;
  let seen = false;
  let tx = 0;
  let ty = 0;
  let mx = 0;
  let my = 0;

  /** Rasterise a shape and pick N evenly spread points from it. */
  const sample = (draw: Draw) => {
    const c = document.createElement('canvas');
    c.width = rw;
    c.height = rh;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    draw(g, rw, rh);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    const w = c.width;
    const h = c.height;
    let area = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i]! > 130) area++;
    let s = Math.sqrt(area / N);
    let out: Point[];
    do {
      out = [];
      for (let y = s / 2, r = 0; y < h; y += s * 0.87, r++) {
        for (let x = s / 2 + ((r % 2) * s) / 2; x < w; x += s) {
          const i = ((y | 0) * w + (x | 0)) * 4;
          if (d[i + 3]! > 130)
            out.push([x - w / 2, y - h / 2, Math.min(3, Math.round(d[i]! / 40))]);
        }
      }
      s *= 1.025;
    } while (out.length > N);
    let q = 7;
    const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
    for (let i = out.length - 1; i > 0; i--) {
      const j = (rnd() * (i + 1)) | 0;
      [out[i], out[j]] = [out[j]!, out[i]!];
    }
    const m = out.length;
    for (let i = 0; m && out.length < N; i++) out.push(out[i % m]!);
    return { pts: out, size: s * 1.42 };
  };

  const build = () => {
    W = cv.clientWidth;
    H = cv.clientHeight;
    if (!W || !H) return;
    D = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * D;
    cv.height = H * D;
    let ox = 0;
    let oy = 0;
    let e: HTMLElement | null = box;
    while (e && e !== host) {
      ox += e.offsetLeft;
      oy += e.offsetTop;
      e = e.offsetParent as HTMLElement | null;
    }
    rw = Math.max(200, (box.clientWidth * 0.94) | 0);
    rh = Math.max(200, box.clientHeight - 84);
    cx = ox + box.clientWidth / 2;
    cy = oy + 10 + rh / 2;
    N = W < 700 ? 1150 : 1900;
    sets = SHAPES.map(sample);
    const set = sets[cur]!;
    ps = set.pts.map((q, i) => ({
      i,
      x: q[0],
      y: q[1],
      z: 0,
      sx: q[0],
      sy: q[1],
      sz: 0,
      a: 1,
      sa: 1,
      s: set.size,
      ss: set.size,
      c: q[2],
      d: Math.random() * 0.45,
      u: 1.25 + Math.random() * 0.5,
      ph: Math.random() * 6.28,
      r: 0.35 + Math.random() * 0.75,
      k: Math.random(),
      t: (Math.random() - 0.5) * 0.5,
      X: 0,
      Y: 0,
      Z: 0,
      K: 1,
      f: 1,
      A: 0,
    }));
    order = ps.slice();
    st = 9;
    frame(0);
    st = Math.min(st, HOLD - 1);
  };

  const go = (n: number, scatter = false) => {
    prev = scatter ? -1 : cur;
    cur = n;
    st = 0;
    if (!sets.length) return;
    for (const p of ps) {
      if (scatter) {
        p.x = (p.k - 0.5) * rw * 2.4;
        p.y = (Math.random() - 0.5) * rh * 2.6;
        p.z = Math.random() * 900 - 500;
      }
      p.sx = p.x;
      p.sy = p.y;
      p.sz = p.z;
      p.sa = p.a;
      p.ss = p.s;
      p.oc = p.c;
    }
    if (rm.matches) {
      st = 9;
      frame(0);
    }
  };

  const frame = (dt: number) => {
    st += dt;
    T += dt;
    mx += (tx - mx) * 0.06;
    my += (ty - my) * 0.06;
    const set = sets[cur]!;
    const still = cur === 4 && prev === 3;
    const drop = cur === 4;
    const fl = 1050 * Math.max(0.6, rw / 800);
    const calm = rm.matches;
    const ry = calm ? 0 : Math.sin(T * 0.55) * 0.26 + mx * 0.55;
    const rx = calm ? 0 : Math.sin(T * 0.4) * 0.07 - my * 0.35;
    const cY = Math.cos(ry);
    const sY = Math.sin(ry);
    const cX = Math.cos(rx);
    const sX = Math.sin(rx);
    const G = cur === 6 && !calm ? grid(rw, rh) : null;
    const beam = (((st * 0.42) % 1.5) - 0.25) * rw - rw / 2;

    for (const p of ps) {
      const q = set.pts[p.i]!;
      const e = still ? 1 : Math.max(0, Math.min(1, (st - p.d) / p.u));
      const es = e < 0.5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2;
      const sw = Math.sin(PI * e);
      const an = p.ph + es * 7;
      const R = sw * rw * 0.36 * p.r;
      p.x = p.sx + (q[0] - p.sx) * es + Math.cos(an) * R;
      p.y = p.sy + (q[1] - p.sy) * es + Math.sin(an) * R * 0.7;
      p.z = p.sz * (1 - es) + sw * (p.k * 1050 - 420) * Math.max(0.5, rw / 800);
      p.a = p.sa + (1 - p.sa) * Math.min(1, e * 2);
      p.s = p.ss + (set.size - p.ss) * es;
      p.c = drop
        ? calm || st > 0.25 + (q[0] / rw + 0.5) * 1.1
          ? q[2]
          : 0
        : e > 0.5
          ? q[2]
          : (p.oc ?? q[2]);
      if (!calm && e === 1) p.z += Math.exp(-Math.pow((q[0] - beam) / (rw * 0.06), 2)) * rw * 0.13;
      if (G && e === 1) {
        const c = Math.max(0, Math.min(G.C - 1, Math.round(q[0] / G.a + (G.C - 1) / 2)));
        const l = Math.max(0, Math.min(G.R - 1, Math.round(q[1] / G.b + (G.R - 1) / 2)));
        const v = Math.max(0, Math.min(1, (st - 2.3 - (c + l) * 0.16) / 1.1));
        const w = v * v * (3 - 2 * v) * PI * 2;
        const x0 = (c - (G.C - 1) / 2) * G.a;
        const dx = q[0] - x0;
        p.x = x0 + dx * Math.cos(w);
        p.z += dx * Math.sin(w) + Math.sin(v * PI) * rw * 0.16;
      }
      if (drop && q[2] === 3 && !calm) {
        const g = st - 1.7 - p.d * 1.5;
        if (g > 0) {
          p.y += g * g * 560;
          p.x += Math.cos(p.ph) * g * 90;
          p.z += g * p.k * 260;
          p.a = Math.max(0, 1 - g * 0.75);
        }
      }
      const X = p.x * cY + p.z * sY;
      const Z = -p.x * sY + p.z * cY;
      const Y = p.y * cX - Z * sX;
      const Z2 = p.y * sX + Z * cX;
      p.Z = Math.min(Z2, fl * 0.78);
      p.K = fl / (fl - p.Z);
      p.X = X * p.K;
      p.Y = Y * p.K;
      p.f = Math.cos(sw * 9 * (p.k + 0.3));
      p.A = p.t + sw * p.r * 5;
    }

    order.sort((a, b) => a.Z - b.Z);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, cv.width, cv.height);
    const side = W >= 900;
    for (const p of order) {
      // Fade out envelopes that would cross the text column or the frame edges.
      const o = Math.max(
        side ? 0 : Math.abs(p.Y) / rh - 0.56,
        side && p.X < 0 ? -p.X / rw - 0.5 : 0,
        side ? -p.Y / rh - 0.56 : 0,
      );
      const al = p.a * Math.max(0, 1 - o * 7);
      if (al < 0.02) continue;
      const w = p.s * p.K;
      const h = w * 0.7;
      const c = Math.cos(p.A);
      const s = Math.sin(p.A);
      const fx = Math.abs(p.f) < 0.12 ? 0.12 : p.f;
      ctx.globalAlpha = al;
      ctx.setTransform(D * c * fx, D * s * fx, -D * s, D * c, D * (cx + p.X), D * (cy + p.Y));
      ctx.drawImage(sprites[p.c]!, -w / 2, -h / 2, w, h);
    }
    host.style.setProperty('--p', String(calm ? 1 : Math.min(1, st / HOLD)));
  };

  const loop = (now: number) => {
    raf = 0;
    if (dead || !on || rm.matches) return;
    const dt = Math.min(0.04, (now - (last || now)) / 1000);
    last = now;
    if (playing && st >= HOLD) {
      const n = (cur + 1) % SHAPES.length;
      go(n);
      onStep(n);
    }
    if (!playing && st > HOLD - 0.05) st = HOLD - 0.05;
    frame(dt);
    raf = requestAnimationFrame(loop);
  };

  const run = () => {
    if (!raf && !dead && on && !rm.matches) {
      last = 0;
      raf = requestAnimationFrame(loop);
    }
  };
  const move = (e: PointerEvent) => {
    const r = host.getBoundingClientRect();
    tx = (e.clientX - r.left) / (r.width || 1) - 0.5;
    ty = (e.clientY - r.top) / (r.height || 1) - 0.5;
  };
  const leave = () => {
    tx = ty = 0;
  };
  const motionChange = () => {
    if (rm.matches) {
      st = 9;
      frame(0);
    } else run();
  };

  host.addEventListener('pointermove', move);
  host.addEventListener('pointerleave', leave);
  rm.addEventListener('change', motionChange);
  const io = new IntersectionObserver(
    (es) => {
      on = es[es.length - 1]!.isIntersecting;
      if (on) {
        if (!seen) {
          seen = true;
          if (!rm.matches) go(cur, true);
        }
        run();
      }
    },
    { threshold: 0.12 },
  );
  const ro = new ResizeObserver(() => {
    if (cv.clientWidth !== W || Math.abs(cv.clientHeight - H) > 2) build();
  });
  build();
  io.observe(host);
  ro.observe(cv);
  document.fonts?.ready.then(() => !dead && build()).catch(() => {});

  return {
    go: (n: number) => go(n),
    play(v: boolean) {
      playing = v;
    },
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
