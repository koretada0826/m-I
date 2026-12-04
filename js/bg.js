/* =========================================================
   Background — slow golden particle wave (three.js)
   ========================================================= */
(function () {
  const canvas = document.getElementById("bg-canvas");
  if (!canvas || !window.THREE) return;

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isSmall = window.innerWidth < 768;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isSmall, alpha: false, powerPreference: isSmall ? "low-power" : "default" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isSmall ? 1.5 : 2));
  renderer.setClearColor(0x060d18, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x060d18, 0.055);

  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
  camera.position.set(0, 2.4, 9);
  camera.lookAt(0, 0, 0);

  // ---- particle grid ----
  const COLS = isSmall ? 90 : 160, ROWS = isSmall ? 50 : 80;
  const SPACING = 0.22;
  const count = COLS * ROWS;
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  let i = 0;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      pos[i * 3] = (c - COLS / 2) * SPACING;
      pos[i * 3 + 1] = 0;
      pos[i * 3 + 2] = (r - ROWS / 2) * SPACING;
      seed[i] = Math.random();
      i++;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPx: { value: renderer.getPixelRatio() },
      uColA: { value: new THREE.Color(0xc2a46a) },
      uColB: { value: new THREE.Color(0xf0e2bb) },
      uFogDensity: { value: 0.055 },
      uIntro: { value: 0 },
    },
    vertexShader: `
      uniform float uTime; uniform float uPx; uniform float uIntro;
      attribute float aSeed;
      varying float vAlpha; varying float vSeed; varying float vH;
      void main(){
        vec3 p = position;
        float t = uTime * 0.35;
        float h = sin(p.x * 0.55 + t) * 0.42
                + sin(p.z * 0.7 + t * 1.3) * 0.28
                + sin((p.x + p.z) * 0.35 - t * 0.8) * 0.35;
        p.y = h * uIntro - (1.0 - uIntro) * 1.5;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float dist = -mv.z;
        gl_PointSize = (1.4 + aSeed * 1.6) * uPx * (9.0 / dist);
        float fog = exp(-0.055 * 0.055 * dist * dist * 1.0);
        vAlpha = fog * (0.35 + 0.65 * smoothstep(-0.8, 0.9, h)) * uIntro;
        vSeed = aSeed; vH = h;
      }`,
    fragmentShader: `
      uniform vec3 uColA; uniform vec3 uColB;
      varying float vAlpha; varying float vSeed; varying float vH;
      void main(){
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.0, d);
        vec3 col = mix(uColA, uColB, smoothstep(0.0, 0.9, vH) * 0.8 + vSeed * 0.2);
        gl_FragColor = vec4(col, a * vAlpha * 0.85);
      }`,
  });

  const points = new THREE.Points(geo, mat);
  points.rotation.y = -0.25;
  scene.add(points);

  // a few drifting dust motes higher up
  const DUST = 260;
  const dpos = new Float32Array(DUST * 3);
  for (let j = 0; j < DUST; j++) {
    dpos[j * 3] = (Math.random() - 0.5) * 22;
    dpos[j * 3 + 1] = Math.random() * 6 - 0.5;
    dpos[j * 3 + 2] = (Math.random() - 0.5) * 16;
  }
  const dgeo = new THREE.BufferGeometry();
  dgeo.setAttribute("position", new THREE.BufferAttribute(dpos, 3));
  // soft round sprite for the dust
  const sc = document.createElement("canvas");
  sc.width = sc.height = 64;
  const sctx = sc.getContext("2d");
  const rg = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, "rgba(255,255,255,1)");
  rg.addColorStop(0.35, "rgba(255,255,255,0.35)");
  rg.addColorStop(1, "rgba(255,255,255,0)");
  sctx.fillStyle = rg;
  sctx.fillRect(0, 0, 64, 64);
  const dmat = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(sc), color: 0xe2cf9f, size: 0.07, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending });
  const dust = new THREE.Points(dgeo, dmat);
  scene.add(dust);

  // ---- interaction ----
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener("pointermove", (e) => {
    mouse.tx = (e.clientX / window.innerWidth - 0.5) * 2;
    mouse.ty = (e.clientY / window.innerHeight - 0.5) * 2;
  });

  let lastW = 0;
  function resize() {
    const w = window.innerWidth;
    // phones: the address bar changes the height while scrolling — ignore that
    if (w === lastW) return;
    lastW = w;
    const h = Math.max(window.innerHeight, document.documentElement.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < 768 ? 70 : 55;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  resize();

  // pause rendering when hero is off-screen
  let visible = true;
  const hero = document.querySelector(".hero");
  if (hero && "IntersectionObserver" in window) {
    new IntersectionObserver((ents) => { visible = ents[0].isIntersecting; }, { rootMargin: "100px" }).observe(hero);
  }

  let scrollY = 0;
  window.addEventListener("scroll", () => { scrollY = window.scrollY; }, { passive: true });

  const clock = new THREE.Clock();
  let intro = 0;
  function tick() {
    requestAnimationFrame(tick);
    if (!visible) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    intro = Math.min(1, intro + dt * 0.5);
    const e = 1 - Math.pow(1 - intro, 3);
    mat.uniforms.uIntro.value = e;
    mat.uniforms.uTime.value = reduce ? 0 : t;
    dmat.opacity = 0.55 * e;

    mouse.x += (mouse.tx - mouse.x) * 0.03;
    mouse.y += (mouse.ty - mouse.y) * 0.03;
    const sp = Math.min(scrollY / window.innerHeight, 1.2);
    camera.position.x = mouse.x * 0.6;
    camera.position.y = 2.4 - mouse.y * 0.3 + sp * 1.2;
    camera.position.z = 9 - sp * 2.0;
    camera.lookAt(0, -sp * 0.6, 0);
    if (!reduce) {
      dust.rotation.y = t * 0.012;
      dust.position.y = Math.sin(t * 0.2) * 0.15;
    }
    renderer.render(scene, camera);
  }
  tick();
})();
