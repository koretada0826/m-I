/* =========================================================
   Fountain-pen writer
   - A broad nib is swept along each SVG path, so stroke width
     changes naturally with direction (real calligraphy).
   - Optional: a gold nib follows the writing point, gold dust
     falls from it, and a sheen passes over the ink at the end.
   - Also draws the small header wordmark and the signature.
   ========================================================= */
(function () {
  // "M&I" lettering (viewBox 800 x 380)
  const MI_STROKES = [
    { d: "M 96 288 C 118 296, 140 262, 156 212 C 172 160, 186 112, 204 82 C 212 70, 223 74, 220 92 C 214 150, 207 214, 201 270 C 230 196, 262 122, 290 82 C 298 72, 309 76, 305 94 C 296 150, 285 220, 281 262 C 277 292, 302 298, 332 276", nib: 15 },
    { d: "M 516 198 C 498 248, 458 292, 418 292 C 384 292, 371 264, 386 238 C 402 210, 444 194, 458 160 C 470 130, 458 98, 434 100 C 410 102, 401 132, 416 162 C 434 202, 476 262, 526 292", nib: 14 },
    { d: "M 568 122 C 592 92, 640 80, 694 92", nib: 12 },
    { d: "M 670 92 C 658 150, 642 228, 632 268 C 624 298, 592 303, 574 286", nib: 15 },
    { d: "M 150 338 C 330 322, 520 322, 684 334", nib: 4, thin: true, flourish: true },
  ];
  const MI_VIEW = { x: 0, y: 0, w: 800, h: 380 };
  const BRAND_VIEW = { x: 84, y: 62, w: 624, h: 248 }; // tight crop around the letters (aspect 2.52)

  // Signature "R. Muroi" (viewBox 400 x 140) — placeholder until the real signature is traced
  const SIGN_STROKES = [
    { d: "M 34 104 C 38 80, 42 56, 48 34", nib: 4.2 },
    { d: "M 44 40 C 64 22, 96 26, 88 48 C 82 62, 62 66, 52 62 C 66 74, 80 94, 98 104", nib: 4.2 },
    { d: "M 108 101 C 109 103, 111 103, 112 101", nib: 4.6 },
    { d: "M 128 104 C 132 82, 138 56, 146 36 C 150 28, 156 30, 154 40 C 152 62, 152 82, 154 98 C 162 72, 172 48, 182 34 C 186 28, 192 30, 190 40 C 186 62, 184 84, 186 98 C 188 106, 198 102, 204 92 C 208 84, 210 78, 212 72 C 210 86, 208 98, 216 102 C 224 104, 230 90, 234 72 C 232 86, 230 98, 238 102 C 244 104, 248 96, 252 88 C 256 80, 258 74, 260 72 C 264 76, 270 74, 274 70 C 272 82, 268 94, 268 102 C 270 92, 280 74, 294 74 C 306 74, 308 90, 300 98 C 292 106, 280 102, 282 92 C 286 84, 298 82, 312 84 C 316 80, 318 76, 320 72 C 318 86, 316 98, 324 102 C 332 104, 340 96, 346 88", nib: 4.2 },
    { d: "M 321 56 C 322 58, 324 58, 325 56", nib: 4.4 },
    { d: "M 40 124 C 140 112, 260 112, 372 118", nib: 2.2, thin: true },
  ];
  const SIGN_VIEW = { x: 20, y: 18, w: 370, h: 118 };

  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  const cache = new Map();
  function sample(d) {
    if (cache.has(d)) return cache.get(d);
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.style.cssText = "position:absolute;width:0;height:0;visibility:hidden";
    const p = document.createElementNS(ns, "path");
    p.setAttribute("d", d);
    svg.appendChild(p);
    document.body.appendChild(svg);
    const len = p.getTotalLength();
    const pts = [];
    for (let s = 0; s <= len; s += 0.6) {
      const pt = p.getPointAtLength(s);
      pts.push({ x: pt.x, y: pt.y, s });
    }
    svg.remove();
    const r = { pts, len };
    cache.set(d, r);
    return r;
  }

  // Only react when the WIDTH changes: mobile browsers fire "resize" every time
  // the address bar slides in/out while scrolling, which would redraw needlessly.
  function onWidthResize(fn) {
    let w = window.innerWidth;
    window.addEventListener("resize", () => {
      if (window.innerWidth === w) return;
      w = window.innerWidth;
      fn();
    });
  }

  function write(canvas, opts = {}) {
    const view = opts.view || MI_VIEW;
    const src = (opts.strokes || MI_STROKES).filter((s) => !(opts.noFlourish && s.flourish));
    const fx = opts.fx || null;
    const nib = opts.nib || null;
    const speed = opts.speed || 1;
    const ink = opts.ink || "gold";
    const nibAngle = ((opts.nibAngle != null ? opts.nibAngle : -38) * Math.PI) / 180;
    const ctx = canvas.getContext("2d");
    const fctx = fx ? fx.getContext("2d") : null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    function size() {
      const r = canvas.getBoundingClientRect();
      [canvas, fx].forEach((c) => {
        if (!c) return;
        c.width = Math.max(1, Math.round(r.width * dpr));
        c.height = Math.max(1, Math.round(r.height * dpr));
      });
    }
    size();
    const scale = () => canvas.width / view.w;
    const strokes = src.map((s) => Object.assign({}, s, sample(s.d)));

    function applyInk() {
      let g;
      if (ink === "blueblack") {
        g = ctx.createLinearGradient(view.x, view.y, view.x + view.w, view.y + view.h);
        g.addColorStop(0, "#1a2742");
        g.addColorStop(0.5, "#24375c");
        g.addColorStop(1, "#141d31");
      } else {
        // metallic gold: bands of light and shadow, like polished leaf
        g = ctx.createLinearGradient(80, 40, 720, 360);
        g.addColorStop(0.0, "#8c6a30");
        g.addColorStop(0.16, "#d8b979");
        g.addColorStop(0.28, "#fff0c8");
        g.addColorStop(0.40, "#c99d55");
        g.addColorStop(0.55, "#7f5e28");
        g.addColorStop(0.68, "#e6cb8e");
        g.addColorStop(0.80, "#fbe8b6");
        g.addColorStop(1.0, "#9a7639");
      }
      ctx.fillStyle = g;
      ctx.strokeStyle = g;
      ctx.lineCap = "round";
    }

    function drawRange(st, a, b) {
      const k = scale();
      ctx.save();
      ctx.scale(k, k);
      ctx.translate(-view.x, -view.y);
      const n = st.pts.length;
      const hair = Math.max(0.5, st.nib * (st.thin ? 0.22 : 0.09));
      for (let i = Math.max(1, a); i <= b && i < n; i++) {
        const p0 = st.pts[i - 1], p1 = st.pts[i];
        const tIn = Math.min(1, p1.s / (st.nib * 0.7));
        const tOut = Math.min(1, (st.len - p1.s) / (st.nib * 1.1));
        const press = 0.9 + 0.1 * Math.sin(p1.s * 0.045);
        const w = st.nib * Math.max(0.14, Math.min(tIn, tOut)) * press;
        const nx = (Math.cos(nibAngle) * w) / 2;
        const ny = (Math.sin(nibAngle) * w) / 2;
        ctx.beginPath();
        ctx.moveTo(p0.x - nx, p0.y - ny);
        ctx.lineTo(p0.x + nx, p0.y + ny);
        ctx.lineTo(p1.x + nx, p1.y + ny);
        ctx.lineTo(p1.x - nx, p1.y - ny);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineWidth = hair;
        ctx.stroke();
      }
      if (a <= 1 && !st.thin) {
        const p = st.pts[0];
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, st.nib * 0.26, st.nib * 0.2, nibAngle, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    /* ---------- nib following the writing point ---------- */
    let nibLift = 0, nibTilt = 0;
    function placeNib(x, y) {
      if (!nib) return;
      const r = canvas.getBoundingClientRect();
      const px = ((x - view.x) / view.w) * r.width;
      const py = ((y - view.y) / view.h) * r.height;
      nib.style.transform = `translate(${px}px, ${py - nibLift}px) rotate(${32 + nibTilt}deg)`;
    }

    /* ---------- gold dust ---------- */
    const dust = [];
    function spawnDust(x, y, n) {
      if (!fctx) return;
      const k = scale();
      for (let i = 0; i < n; i++) {
        dust.push({
          x: (x - view.x) * k, y: (y - view.y) * k,
          vx: (Math.random() - 0.5) * 0.5 * dpr,
          vy: (Math.random() * 0.4 + 0.1) * dpr,
          life: 1, decay: 0.012 + Math.random() * 0.02,
          r: (Math.random() * 1.3 + 0.4) * dpr,
        });
      }
    }

    /* ---------- sheen sweeping across the ink ---------- */
    let sheen = -1;
    function drawFx() {
      if (!fctx) return;
      fctx.clearRect(0, 0, fx.width, fx.height);
      if (sheen >= 0) {
        fctx.globalCompositeOperation = "source-over";
        fctx.drawImage(canvas, 0, 0);
        fctx.globalCompositeOperation = "source-in";
        const w = fx.width, x = -0.3 * w + sheen * 1.6 * w;
        const g = fctx.createLinearGradient(x - w * 0.12, 0, x + w * 0.12, fx.height * 0.4);
        g.addColorStop(0, "rgba(255,250,230,0)");
        g.addColorStop(0.5, "rgba(255,250,230,0.95)");
        g.addColorStop(1, "rgba(255,250,230,0)");
        fctx.fillStyle = g;
        fctx.fillRect(0, 0, w, fx.height);
      }
      fctx.globalCompositeOperation = "lighter";
      for (let i = dust.length - 1; i >= 0; i--) {
        const p = dust[i];
        p.x += p.vx; p.y += p.vy; p.vy += 0.015 * dpr; p.life -= p.decay;
        if (p.life <= 0) { dust.splice(i, 1); continue; }
        fctx.fillStyle = `rgba(245, 220, 160, ${p.life * 0.9})`;
        fctx.beginPath();
        fctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        fctx.fill();
      }
      fctx.globalCompositeOperation = "source-over";
    }

    function drawAll() {
      size();
      applyInk();
      strokes.forEach((st) => drawRange(st, 1, st.pts.length - 1));
    }

    if (opts.instant) {
      drawAll();
      onWidthResize(drawAll);
      return Promise.resolve();
    }

    function idleLoop() {
      if (!fctx) return;
      let last = performance.now(), next = last + 400, onScreen = true;
      if ("IntersectionObserver" in window) {
        new IntersectionObserver((e) => { onScreen = e[0].isIntersecting; }).observe(fx);
      }
      function loop(now) {
        if (!onScreen) { last = now; requestAnimationFrame(loop); return; }
        if (sheen < 0 && now > next) sheen = 0;
        if (sheen >= 0) {
          sheen += (now - last) / 1900;
          if (sheen > 1) { sheen = -1; next = now + 6500; }
        }
        last = now;
        drawFx();
        requestAnimationFrame(loop);
      }
      requestAnimationFrame(loop);
    }

    return new Promise((resolve) => {
      applyInk();
      let si = 0, drawn = 0, t0 = null, pauseStart = 0, pauseUntil = 0;
      if (nib) {
        const p = strokes[0].pts[0];
        nibLift = 40; placeNib(p.x, p.y);
        nib.classList.add("is-on");
      }

      function frame(now) {
        if (si >= strokes.length) {
          if (nib) { nib.classList.add("is-off"); nibLift = 0; }
          onWidthResize(drawAll);
          idleLoop();
          resolve();
          return;
        }
        const st = strokes[si];
        if (now < pauseUntil) {
          const t = (now - pauseStart) / (pauseUntil - pauseStart);
          const prev = strokes[si - 1] ? strokes[si - 1].pts[strokes[si - 1].pts.length - 1] : st.pts[0];
          const nx = st.pts[0];
          const e = easeInOut(t);
          nibLift = Math.sin(t * Math.PI) * 18;
          placeNib(prev.x + (nx.x - prev.x) * e, prev.y + (nx.y - prev.y) * e);
          drawFx();
          requestAnimationFrame(frame);
          return;
        }
        nibLift = Math.max(0, nibLift * 0.85);
        const dur = (Math.pow(st.len, 0.82) * 4.4) / speed;
        if (t0 === null) t0 = now;
        const t = Math.min(1, (now - t0) / dur);
        const target = Math.floor(easeInOut(t) * (st.pts.length - 1));
        if (target > drawn) {
          drawRange(st, drawn + 1, target);
          const p = st.pts[target], q = st.pts[Math.max(0, target - 6)];
          nibTilt = Math.max(-6, Math.min(6, (p.x - q.x) * 0.6));
          if (Math.random() < 0.6) spawnDust(p.x, p.y, st.thin ? 1 : 2);
          drawn = target;
        }
        placeNib(st.pts[drawn].x, st.pts[drawn].y);
        drawFx();
        if (t >= 1) {
          si++; drawn = 0; t0 = null;
          pauseStart = now;
          pauseUntil = now + 260 / speed;
        }
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
  }

  window.MIPen = {
    write,
    brand: (canvas) => write(canvas, { instant: true, view: BRAND_VIEW, noFlourish: true }),
    sign: (canvas, opts = {}) => write(canvas, Object.assign({ strokes: SIGN_STROKES, view: SIGN_VIEW, ink: "blueblack", nibAngle: -30 }, opts)),
    MI_VIEW, BRAND_VIEW,
  };
})();
