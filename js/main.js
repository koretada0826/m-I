/* =========================================================
   M&I Holdings — main interactions
   ========================================================= */
(function () {
  const html = document.documentElement;
  const body = document.body;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hasGSAP = !!window.gsap;
  const isHome = body.dataset.page === "home";

  if (hasGSAP && !reduce) html.classList.add("js-motion");
  if (hasGSAP) {
    gsap.registerPlugin(ScrollTrigger);
    // don't recalculate every pinned section when the phone's address bar slides
    ScrollTrigger.config({ ignoreMobileResize: true });
  }

  /* ---------- Smooth scroll (Lenis) ---------- */
  let lenis = null;
  if (window.Lenis && !reduce) {
    lenis = new Lenis({ duration: 1.25, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
    if (hasGSAP) {
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }
  const stopScroll = () => { body.classList.add("is-loading"); lenis && lenis.stop(); };
  const startScroll = () => { body.classList.remove("is-loading"); lenis && lenis.start(); };

  /* ---------- Anchor links ---------- */
  document.querySelectorAll('a[href^="#"], a[href*=".html#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const url = new URL(a.href, location.href);
      if (url.pathname !== location.pathname || !url.hash) return;
      const target = document.querySelector(url.hash);
      if (!target) return;
      e.preventDefault();
      body.classList.remove("menu-open");
      if (lenis) lenis.scrollTo(target, { offset: -70, duration: 1.6 });
      else target.scrollIntoView({ behavior: "smooth" });
    });
  });

  /* ---------- Header / menu ---------- */
  const header = document.querySelector(".site-header");
  const onScroll = () => header && header.classList.toggle("is-scrolled", window.scrollY > 60);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  const menuBtn = document.querySelector(".menu-btn");
  if (menuBtn) {
    menuBtn.addEventListener("click", () => {
      const open = body.classList.toggle("menu-open");
      menuBtn.setAttribute("aria-expanded", open);
    });
  }
  document.querySelectorAll(".to-top").forEach((b) =>
    b.addEventListener("click", () => (lenis ? lenis.scrollTo(0, { duration: 2 }) : window.scrollTo({ top: 0, behavior: "smooth" })))
  );

  /* ---------- Split headings into lines ---------- */
  document.querySelectorAll("[data-split]").forEach((el) => {
    const parts = el.innerHTML.split(/<br\s*\/?>/i);
    el.innerHTML = parts.map((p) => `<span class="split-line"><span>${p.trim()}</span></span>`).join("");
  });

  /* ---------- Japanese phrase-aware line breaks (BudouX) ---------- */
  if (window.customElements && customElements.get("budoux-ja")) {
    const targets = document.querySelectorAll("p, li, dd, dt, h3, .split-line > span, .page-hero__title, .band__caption span, .g-row__text, .issue__text");
    targets.forEach((el) => {
      // only wrap plain text blocks; elements laid out as grids/flex with classed children are left alone
      const structural = Array.from(el.children).some((c) => c.className || !/^(BR|WBR|A|STRONG|EM|B|SMALL)$/.test(c.tagName));
      if (structural || el.closest("budoux-ja, .loader, .gnav, .footer__nav, .manifesto__vert")) return;
      if (!/[぀-ヿ一-龯]/.test(el.textContent)) return;
      const b = document.createElement("budoux-ja");
      while (el.firstChild) b.appendChild(el.firstChild);
      el.appendChild(b);
    });
  }

  /* ---------- Vertical manifesto: one span per character ---------- */
  document.querySelectorAll(".mv-col").forEach((col) => {
    col.innerHTML = Array.from(col.textContent).map((ch) => `<span class="mv-ch">${ch}</span>`).join("");
  });

  /* ---------- Pen-written wordmark in header & footer ---------- */
  if (window.MIPen) {
    document.querySelectorAll(".brand-pen").forEach((c) => window.MIPen.brand(c));
    // on the top page the header wordmark waits for the written "M&I" to arrive
    if (isHome && hasGSAP && !reduce) {
      const hb = document.querySelector(".site-header .brand-pen");
      if (hb) { hb.style.transition = "none"; hb.classList.add("is-await"); hb.offsetWidth; hb.style.transition = ""; }
    }
    if (!hasGSAP || reduce) document.querySelectorAll(".sign-canvas").forEach((c) => window.MIPen.sign(c, { instant: true }));
  }

  /* ---------- Page transition: a navy curtain falls, a gold line is drawn ---------- */
  document.querySelectorAll("a[href]").forEach((a) => {
    a.addEventListener("click", (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || a.target === "_blank") return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      if (!/(\.html|\/)$/.test(url.pathname)) return;
      if (!hasGSAP || reduce) return;
      e.preventDefault();
      body.classList.remove("menu-open");
      const el = document.createElement("div");
      el.className = "page-leave";
      el.innerHTML = "<i></i>";
      body.appendChild(el);
      let gone = false;
      const go = () => { if (!gone) { gone = true; location.href = url.href; } };
      setTimeout(go, 1500); // fallback if animations are paused (e.g. background tab)
      gsap.timeline({ onComplete: go })
        .to(el, { clipPath: "inset(0 0 0% 0)", duration: 0.8, ease: "expo.inOut" })
        .to(el.querySelector("i"), { scaleX: 1, duration: 0.6, ease: "expo.out" }, "-=0.25");
    });
  });
  window.addEventListener("pageshow", (e) => { if (e.persisted) document.querySelectorAll(".page-leave").forEach((n) => n.remove()); });

  /* ---------- Big dial: guilloché engraving + minute track ---------- */
  const gEl = document.querySelector(".ix__guilloche");
  if (gEl) {
    let g = "";
    for (let k = 0; k < 72; k++) g += `<ellipse cx="300" cy="300" rx="168" ry="58" transform="rotate(${k * 2.5} 300 300)" fill="none" stroke="rgba(226,207,159,0.07)" stroke-width="0.6"/>`;
    for (let k = 0; k < 48; k++) {
      const a = (k / 48) * Math.PI * 2;
      g += `<circle cx="${(300 + Math.cos(a) * 52).toFixed(1)}" cy="${(300 + Math.sin(a) * 52).toFixed(1)}" r="112" fill="none" stroke="rgba(226,207,159,0.05)" stroke-width="0.6"/>`;
    }
    gEl.innerHTML = g;
    const tEl = document.querySelector(".ix__ticks");
    let t = "";
    for (let k = 0; k < 120; k++) {
      const a = (k / 120) * Math.PI * 2;
      const major = k % 24 === 0, mid = k % 6 === 0;
      const r1 = major ? 262 : mid ? 268 : 272, r2 = 280;
      t += `<line x1="${(300 + Math.sin(a) * r1).toFixed(1)}" y1="${(300 - Math.cos(a) * r1).toFixed(1)}" x2="${(300 + Math.sin(a) * r2).toFixed(1)}" y2="${(300 - Math.cos(a) * r2).toFixed(1)}" stroke="rgba(226,207,159,${major ? 0.9 : mid ? 0.5 : 0.25})" stroke-width="${major ? 2 : 0.8}"/>`;
    }
    tEl.innerHTML = t;
  }

  /* ---------- Watch-dial ornaments ---------- */
  document.querySelectorAll(".issue__dial").forEach((el) => {
    let ticks = "";
    for (let k = 0; k < 60; k++) {
      const a = (k / 60) * Math.PI * 2;
      const major = k % 5 === 0;
      const r1 = major ? 80 : 85, r2 = 90;
      const x1 = 100 + Math.sin(a) * r1, y1 = 100 - Math.cos(a) * r1;
      const x2 = 100 + Math.sin(a) * r2, y2 = 100 - Math.cos(a) * r2;
      ticks += `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="rgba(226,207,159,${major ? 0.75 : 0.35})" stroke-width="${major ? 1 : 0.6}"/>`;
    }
    el.innerHTML = `<svg viewBox="0 0 200 200">
      <circle cx="100" cy="100" r="96" fill="none" stroke="rgba(194,164,106,0.35)" stroke-width="0.6"/>
      <circle cx="100" cy="100" r="74" fill="none" stroke="rgba(194,164,106,0.22)" stroke-width="0.6" stroke-dasharray="1 3"/>
      ${ticks}
      <circle cx="100" cy="4" r="2" fill="#e2cf9f"/>
    </svg>`;
  });

  /* ---------- Scroll animations ---------- */
  function initScrollMotion() {
    if (!hasGSAP || reduce) return;

    // "emerge from the void": far back, blurred, small → front & sharp
    const emerge = { opacity: 0, scale: 0.84, z: -220, y: 40, filter: "blur(14px)", transformPerspective: 1200 };
    const settle = { opacity: 1, scale: 1, z: 0, y: 0, filter: "blur(0px)", duration: 1.6, ease: "expo.out", clearProps: "filter" };

    // plain text only fades up gently; the "depth" entrance is kept for objects (cards, panels)
    const soft = { opacity: 0, y: 22 };
    const softTo = { opacity: 1, y: 0, duration: 1.4, ease: "power3.out" };
    const isText = (el) => el.tagName === "P" || el.classList.contains("sec-label") || el.tagName === "H3";
    gsap.utils.toArray(".rv").forEach((el) => {
      const st = { scrollTrigger: { trigger: el, start: "top 88%" } };
      if (isText(el)) gsap.fromTo(el, soft, Object.assign({}, softTo, st));
      else gsap.fromTo(el, emerge, Object.assign({}, settle, st));
    });
    gsap.utils.toArray(".rv-stagger").forEach((group) => {
      const kids = Array.from(group.children);
      const st = { stagger: 0.12, scrollTrigger: { trigger: group, start: "top 85%" } };
      if (kids.every(isText)) gsap.fromTo(kids, soft, Object.assign({}, softTo, st));
      else gsap.fromTo(kids, emerge, Object.assign({}, settle, st));
    });

    /* ----- Manifesto: characters soak in like ink, then the seal is pressed ----- */
    const vert = document.querySelector(".manifesto__vert");
    if (vert) {
      const tl = gsap.timeline({ scrollTrigger: { trigger: vert, start: "top 72%" } });
      tl.fromTo(vert.querySelectorAll(".mv-ch"), { opacity: 0, scale: 1.25, filter: "blur(10px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 1.3, ease: "power2.out", stagger: 0.085 })
        .fromTo(".manifesto__seal", { opacity: 0, scale: 2.2, rotate: -18 }, { opacity: 1, scale: 0.94, rotate: -4, duration: 0.42, ease: "power4.in" }, "-=0.2")
        .to(".manifesto__seal", { scale: 1, duration: 0.6, ease: "elastic.out(1, 0.5)" })
        .fromTo(".manifesto__side > *", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 1.2, stagger: 0.12, ease: "power3.out" }, "-=1.2");
      const cols = vert.querySelectorAll(".mv-col");
      gsap.fromTo(cols[0], { yPercent: 4 }, { yPercent: -4, ease: "none", scrollTrigger: { trigger: ".manifesto", start: "top bottom", end: "bottom top", scrub: true } });
      gsap.fromTo(cols[1], { yPercent: -3 }, { yPercent: 6, ease: "none", scrollTrigger: { trigger: ".manifesto", start: "top bottom", end: "bottom top", scrub: true } });
    }

    /* ----- Signature is written when the message comes into view ----- */
    document.querySelectorAll(".sign-canvas").forEach((c) => {
      ScrollTrigger.create({ trigger: c, start: "top 88%", once: true, onEnter: () => window.MIPen && window.MIPen.sign(c, { speed: 1.15 }) });
    });

    // Headings: each line rises from behind a mask
    gsap.utils.toArray("[data-split]").forEach((el) => {
      if (el.closest(".hero")) return;
      gsap.from(el.querySelectorAll(".split-line > span"), {
        yPercent: 110, opacity: 0, filter: "blur(6px)", duration: 1.4, ease: "expo.out", stagger: 0.1,
        scrollTrigger: { trigger: el, start: "top 88%" },
      });
    });

    // Images: curtain wipe + slow zoom-out
    gsap.utils.toArray(".img-reveal").forEach((wrap) => {
      const img = wrap.querySelector("img");
      const tl = gsap.timeline({ scrollTrigger: { trigger: wrap, start: "top 85%" } });
      tl.to(wrap, { clipPath: "inset(0% 0 0 0)", duration: 1.6, ease: "expo.inOut" });
      if (img) tl.from(img, { scale: 1.35, duration: 2.2, ease: "expo.out" }, 0.1);
      if (img) gsap.to(img, { yPercent: -6, ease: "none", scrollTrigger: { trigger: wrap, start: "top bottom", end: "bottom top", scrub: true } });
    });

    // Big background words drift sideways
    gsap.utils.toArray(".big-en").forEach((el, i) => {
      gsap.fromTo(el, { xPercent: i % 2 ? -8 : 8 }, { xPercent: i % 2 ? 8 : -8, ease: "none", scrollTrigger: { trigger: el.parentElement, start: "top bottom", end: "bottom top", scrub: true } });
    });

    // Parallax backgrounds
    gsap.utils.toArray("[data-parallax]").forEach((el) => {
      gsap.fromTo(el, { yPercent: -8 }, { yPercent: 8, ease: "none", scrollTrigger: { trigger: el.parentElement, start: "top bottom", end: "bottom top", scrub: true } });
    });

    /* ----- 02 Issues: pinned watch movement ----- */
    const ix = document.querySelector(".ix");
    if (ix) {
      ix.classList.add("ix--live");
      const panels = gsap.utils.toArray(".ix__panel");
      const markers = gsap.utils.toArray(".ix__marker");
      const navBtns = gsap.utils.toArray(".ix__nav button");
      const cur = ix.querySelector(".ix__count .cur");
      const hand = ix.querySelector(".ix__hand");
      const prog = ix.querySelector(".ix__progress");
      const C = 2 * Math.PI * 250;
      const isPhone = window.matchMedia("(max-width: 860px)").matches;
      const N = panels.length;
      gsap.set(prog, { strokeDasharray: C, strokeDashoffset: C });
      gsap.set(hand, { rotation: 0, svgOrigin: "300 300" });
      let active = -1;

      function show(i) {
        if (i === active) return;
        const prev = panels[active];
        active = i;
        // desktop: the hand jumps to the next numeral like a watch movement
        // (on phones the hand follows the finger instead — see onUpdate)
        if (!isPhone) gsap.to(hand, { rotation: i * 72, svgOrigin: "300 300", duration: 0.9, ease: "back.out(2.2)", overwrite: true });
        markers.forEach((m, k) => m.classList.toggle("is-active", k === i));
        navBtns.forEach((b, k) => b.classList.toggle("is-active", k === i));
        cur.textContent = String(i + 1).padStart(2, "0");
        if (prev) {
          gsap.to(prev, { opacity: 0, y: -30, filter: "blur(10px)", duration: 0.5, ease: "power2.in", onComplete: () => prev.classList.remove("is-active") });
        }
        const p = panels[i];
        p.classList.add("is-active");
        const tl = gsap.timeline({ delay: prev ? 0.35 : 0 });
        tl.fromTo(p, { opacity: 0, y: 40, filter: "blur(12px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 1, ease: "expo.out" })
          .fromTo(p.querySelector(".ix__roman"), { opacity: 0, scale: 0.8, rotate: -8 }, { opacity: 1, scale: 1, rotate: 0, duration: 1.6, ease: "expo.out" }, 0)
          .fromTo(p.querySelector(".ix__rule"), { scaleX: 0 }, { scaleX: 1, duration: 1.2, ease: "expo.inOut" }, 0.15)
          .fromTo(p.querySelector(".ix__answer"), { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 1, ease: "expo.out" }, 0.35);
      }

      // phones: a flick scrolls far, so give each challenge more room,
      // let the hand turn with the finger, and settle on the nearest numeral
      const per = isPhone ? 1.3 : 0.75;
      const st = ScrollTrigger.create({
        trigger: ix, start: "top top", end: () => "+=" + window.innerHeight * per * N, pin: true, pinSpacing: true, anticipatePin: 1,
        snap: isPhone ? {
          snapTo: (v) => (Math.min(N - 1, Math.max(0, Math.round(v * N - 0.5))) + 0.5) / N,
          duration: { min: 0.35, max: 0.9 }, delay: 0.12, ease: "power2.inOut",
        } : false,
        onUpdate: (self) => {
          gsap.set(prog, { strokeDashoffset: C * (1 - self.progress) });
          if (isPhone) {
            const r = Math.min(N - 1, Math.max(0, self.progress * N - 0.5)) * 72;
            gsap.to(hand, { rotation: r, svgOrigin: "300 300", duration: 0.45, ease: "power3.out", overwrite: true });
          }
          show(Math.min(N - 1, Math.floor(self.progress * N)));
        },
      });
      show(0);

      // guilloché slowly turns while the section is pinned
      gsap.to(".ix__guilloche", { rotation: 40, svgOrigin: "300 300", ease: "none", scrollTrigger: { trigger: ix, start: "top bottom", end: () => "+=" + window.innerHeight * (0.75 * N + 2), scrub: 1 } });
      // dial rises from the depth on entry
      gsap.from(".ix__dial-wrap", { opacity: 0, scale: 0.7, rotate: -30, filter: "blur(16px)", duration: 2, ease: "expo.out", scrollTrigger: { trigger: ix, start: "top 80%" } });
      gsap.from(".ix__right", { opacity: 0, x: 60, filter: "blur(12px)", duration: 1.6, ease: "expo.out", scrollTrigger: { trigger: ix, start: "top 70%" } });

      const goTo = (i) => {
        const y = st.start + ((i + 0.5) / N) * (st.end - st.start);
        lenis ? lenis.scrollTo(y, { duration: 1.4 }) : window.scrollTo({ top: y, behavior: "smooth" });
      };
      navBtns.forEach((b, i) => b.addEventListener("click", () => goTo(i)));
      markers.forEach((m, i) => m.addEventListener("click", () => goTo(i)));
    }

    /* ----- 03 Support band: two panels open, frame draws, lines extend ----- */
    const band = document.querySelector(".service__band");
    if (band) {
      const tl = gsap.timeline({ scrollTrigger: { trigger: band, start: "top 75%" } });
      tl.fromTo(".service__band-body", { clipPath: "inset(0 0 0 100%)" }, { clipPath: "inset(0 0 0 0%)", duration: 1.6, ease: "expo.inOut" }, 0.15)
        .to(".band__frame", { clipPath: "inset(0 0% 0% 0)", duration: 1.8, ease: "expo.inOut" }, 0.9)
        .from(".band__caption > *", { opacity: 0, y: 24, filter: "blur(8px)", duration: 1.2, stagger: 0.12, ease: "expo.out" }, 1.4)
        .from(".band__bignum", { opacity: 0, x: 80, duration: 2, ease: "expo.out" }, 0.9)
        .fromTo(".band-in", { opacity: 0, y: 30, filter: "blur(8px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 1.2, stagger: 0.12, ease: "expo.out" }, 1.0)
        .fromTo(".support-list li", { "--ln": 0 }, { "--ln": 1, duration: 1.4, stagger: 0.14, ease: "expo.inOut" }, 1.2)
        .from(".support-list .sl__num", { opacity: 0, x: -30, duration: 1, stagger: 0.14, ease: "expo.out" }, 1.5)
        .from(".support-list .sl__body", { opacity: 0, x: 40, filter: "blur(6px)", duration: 1.2, stagger: 0.14, ease: "expo.out" }, 1.6);
      gsap.to(".band__bignum", { yPercent: 25, ease: "none", scrollTrigger: { trigger: band, start: "top bottom", end: "bottom top", scrub: true } });
      const bd = document.querySelector(".band__dial svg");
      if (bd) gsap.to(bd, { rotation: 120, ease: "none", scrollTrigger: { trigger: band, start: "top bottom", end: "bottom top", scrub: 1 } });
    }

    /* ----- 04 Process: glowing head travels the line, steps light up ----- */
    const timeline = document.querySelector(".timeline");
    if (timeline) {
      const lineFill = timeline.querySelector(".timeline__line i");
      const head = timeline.querySelector(".timeline__head");
      ScrollTrigger.create({
        trigger: timeline, start: "top 62%", end: "bottom 62%", scrub: 0.6,
        onUpdate: (st) => {
          gsap.set(lineFill, { scaleY: st.progress });
          head.style.top = st.progress * 100 + "%";
        },
        onToggle: (st) => timeline.classList.toggle("is-running", st.isActive),
      });
      const mobile = window.matchMedia("(max-width: 767px)").matches;
      gsap.utils.toArray(".step").forEach((step, i) => {
        ScrollTrigger.create({ trigger: step.querySelector(".step__dot"), start: "top 62%", onEnter: () => step.classList.add("is-active"), onLeaveBack: () => step.classList.remove("is-active") });
        const numFrom = mobile ? 40 : i % 2 ? 90 : -90;
        const bodyFrom = mobile ? 40 : i % 2 ? -90 : 90;
        const tl = gsap.timeline({ scrollTrigger: { trigger: step, start: "top 78%" } });
        tl.fromTo(step.querySelector(".step__num"), { opacity: 0, x: numFrom, scale: 0.82, filter: "blur(14px)" }, { opacity: 1, x: 0, scale: 1, filter: "blur(0px)", duration: 1.6, ease: "expo.out" })
          .fromTo(step.querySelector(".step__body"), { opacity: 0, x: bodyFrom, filter: "blur(10px)" }, { opacity: 1, x: 0, filter: "blur(0px)", duration: 1.6, ease: "expo.out" }, 0.12)
          .from(step.querySelectorAll(".step__body li"), { opacity: 0, y: 14, duration: 0.9, stagger: 0.08, ease: "power3.out" }, 0.5);
      });
    }

    // Number count-up
    gsap.utils.toArray(".count").forEach((el) => {
      const to = parseFloat(el.dataset.to);
      const obj = { v: 0 };
      gsap.to(obj, {
        v: to, duration: 2.2, ease: "power3.out",
        scrollTrigger: { trigger: el, start: "top 85%" },
        onUpdate: () => (el.textContent = el.hasAttribute("data-plain") ? String(Math.round(obj.v)) : Math.round(obj.v).toLocaleString("ja-JP")),
      });
    });

    // Contact background slow zoom
    const cbg = document.querySelector(".contact__bg");
    if (cbg) gsap.fromTo(cbg, { scale: 1.15 }, { scale: 1, ease: "none", scrollTrigger: { trigger: ".contact", start: "top bottom", end: "bottom top", scrub: true } });

    // the pinned dial adds scroll length: re-measure every trigger in page order
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
  }

  /* ---------- Home: loader → pen writing → hero ---------- */
  function runHome() {
    const loader = document.querySelector(".loader");
    const numEl = document.querySelector(".loader__count .num");
    const bar = document.querySelector(".loader__bar i");
    const penCanvas = document.getElementById("pen-canvas");
    const fx = document.getElementById("pen-fx");
    const nib = document.querySelector(".pen-nib");

    if (!hasGSAP || reduce) {
      if (loader) loader.remove();
      window.MIPen && penCanvas && window.MIPen.write(penCanvas, { instant: true });
      initScrollMotion();
      return;
    }

    // ?nointro — skip the opening (for checking the page while editing)
    if (new URLSearchParams(location.search).has("nointro")) {
      loader && loader.remove();
      window.MIPen.write(penCanvas, { instant: true });
      gsap.set(".hero__sub, .hero__copy, .site-header, .hero__scroll, .hero__side", { opacity: 1 });
      gsap.set(".hero__rule", { scaleY: 1 });
      initScrollMotion();
      initHeroMorph();
      return;
    }

    stopScroll();
    window.scrollTo(0, 0);

    // --- real loading progress: images + fonts + window load
    const imgs = Array.from(document.images);
    const total = imgs.length + 2;
    let done = 0;
    const bump = () => { done = Math.min(total, done + 1); };
    imgs.forEach((im) => { if (im.complete) bump(); else { im.addEventListener("load", bump, { once: true }); im.addEventListener("error", bump, { once: true }); } });
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(bump);
    if (document.readyState === "complete") bump(); else window.addEventListener("load", bump, { once: true });

    let seen = false;
    try { seen = sessionStorage.getItem("mi_seen") === "1"; sessionStorage.setItem("mi_seen", "1"); } catch (e) {}
    const MIN = seen ? 1300 : 2800; // ms — graceful count-up; shorter when returning in the same visit
    const start = performance.now();
    let shown = 0, last = start;
    function tick(now) {
      const dt = Math.min(1000, now - last); last = now;
      const timeP = Math.min(1, (now - start) / MIN);
      const timeEase = 1 - Math.pow(1 - timeP, 2.2);
      // never keep visitors waiting: after 6s treat loading as complete
      const real = now - start > 6000 ? 1 : done / total;
      const target = Math.min(timeEase, real) * 100;
      // time-based smoothing: same speed regardless of frame rate
      shown += (target - shown) * (1 - Math.pow(0.0005, dt / 1000));
      if (target >= 100 && shown > 99.4) shown = 100;
      const v = Math.floor(shown);
      numEl.textContent = String(v).padStart(2, "0");
      bar.style.transform = `scaleX(${shown / 100})`;
      if (v < 100) requestAnimationFrame(tick); else finish();
    }
    requestAnimationFrame(tick);

    function finish() {
      const tl = gsap.timeline();
      tl.to(".loader__count", { yPercent: -30, opacity: 0, filter: "blur(10px)", duration: 1, ease: "expo.in", delay: 0.25 })
        .to(".loader__top, .loader__meta, .loader__word", { opacity: 0, duration: 0.6 }, "<")
        .to(".loader__bar", { scaleX: 0, transformOrigin: "right", duration: 0.9, ease: "expo.inOut" }, "<0.1")
        .add(() => loader.remove())
        .add(() => {
          window.MIPen.write(penCanvas, { fx, nib, speed: seen ? 1.5 : 1 }).then(showHero);
        }, "+=0.1");
    }

    function showHero() {
      const tl = gsap.timeline({ onComplete: () => { startScroll(); initHeroMorph(); } });
      tl.fromTo(".hero__sub", { opacity: 0, letterSpacing: "1.6em", filter: "blur(8px)" }, { opacity: 1, letterSpacing: "0.9em", filter: "blur(0px)", duration: 1.8, ease: "expo.out" })
        .to(".hero__rule", { scaleY: 1, duration: 1.2, ease: "expo.inOut" }, "-=1.2")
        .fromTo(".hero__copy", { opacity: 0, y: 20, filter: "blur(8px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 1.4, ease: "expo.out" }, "-=0.6")
        .to(".site-header, .hero__scroll, .hero__side", { opacity: 1, duration: 1.2, stagger: 0.08 }, "-=0.8");
    }

    initScrollMotion();
  }

  /* ---------- Home: the written "M&I" glides into the header and becomes the logo ---------- */
  function initHeroMorph() {
    const pen = document.querySelector(".hero__pen");
    const brandC = document.querySelector(".site-header .brand-pen");
    if (!pen || !brandC || !window.MIPen) return;
    const V = window.MIPen.MI_VIEW, B = window.MIPen.BRAND_VIEW;
    const fx = (B.x - V.x) / V.w, fy = (B.y - V.y) / V.h, fw = B.w / V.w;
    const fades = document.querySelectorAll(".hero__sub, .hero__rule, .hero__copy, .hero__scroll, .hero__side");
    let base, tgt;
    pen.style.transformOrigin = "0 0";
    pen.style.willChange = "transform";

    function measure() {
      const keep = pen.style.transform;
      pen.style.transform = "none";
      const r = pen.getBoundingClientRect();
      base = { left: r.left, top: r.top + window.scrollY, w: r.width, h: r.height };
      const t = brandC.getBoundingClientRect();
      tgt = { left: t.left, top: t.top, w: t.width };
      pen.style.transform = keep;
    }
    function update() {
      const y = window.scrollY;
      const raw = Math.min(1, Math.max(0, y / (window.innerHeight * 0.55)));
      const p = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
      const sEnd = tgt.w / (base.w * fw);
      const s = 1 + (sEnd - 1) * p;
      // where the letters' top-left corner should be, lerped from its resting place to the header
      const cx = base.left + base.w * fx + (tgt.left - (base.left + base.w * fx)) * p;
      const cy = base.top + base.h * fy + (tgt.top - (base.top + base.h * fy)) * p;
      const tx = cx - s * base.w * fx - base.left;
      const ty = cy - s * base.h * fy - (base.top - y);
      pen.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
      const arrived = p > 0.985;
      pen.style.opacity = arrived ? 0 : 1;
      brandC.classList.toggle("is-await", !arrived);
      const f = 1 - Math.min(1, raw * 2.4);
      fades.forEach((el) => (el.style.opacity = f));
    }
    brandC.classList.add("is-await");
    measure();
    update();
    window.addEventListener("scroll", update, { passive: true });
    if (lenis) lenis.on("scroll", update);
    let lastW = window.innerWidth;
    window.addEventListener("resize", () => {
      if (window.innerWidth === lastW) return;
      lastW = window.innerWidth;
      measure(); update();
    });
  }

  /* ---------- Sub pages: curtain + title ---------- */
  function runSub() {
    const curtain = document.querySelector(".curtain");
    if (!hasGSAP || reduce) { curtain && curtain.remove(); initScrollMotion(); return; }
    gsap.set(".site-header", { opacity: 1 });
    const tl = gsap.timeline();
    tl.fromTo(".curtain__mark", { opacity: 0, filter: "blur(10px)", scale: 0.9 }, { opacity: 1, filter: "blur(0px)", scale: 1, duration: 0.9, ease: "expo.out" })
      .to(".curtain__mark", { opacity: 0, duration: 0.5, delay: 0.2 })
      .to(curtain, { yPercent: -100, duration: 1.2, ease: "expo.inOut" }, "-=0.2")
      .add(() => curtain.remove())
      .from(".page-hero__bg", { scale: 1.25, duration: 2.4, ease: "expo.out" }, "-=1")
      .from(".page-hero__en", { opacity: 0, y: 60, filter: "blur(12px)", duration: 1.6, ease: "expo.out" }, "-=2")
      .from(".page-hero__title, .page-hero__lead, .breadcrumb", { opacity: 0, y: 20, duration: 1.2, stagger: 0.1, ease: "expo.out" }, "-=1.3");
    initScrollMotion();
  }

  if (isHome) runHome(); else runSub();
})();
