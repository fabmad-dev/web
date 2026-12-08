(() => {
  const root = document.documentElement;
  const reduce = root.dataset.motion === "off";
  const store = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const UI = {
    es: { light: "Claro", dark: "Oscuro", toDark: "Cambiar a modo oscuro", toLight: "Cambiar a modo claro", on: "Animaciones: sí", menu: "Menú", close: "Cerrar menú", off: "Animaciones: no" },
    en: { light: "Light", dark: "Dark", toDark: "Switch to dark mode", toLight: "Switch to light mode", on: "Animations: on", menu: "Menu", close: "Close menu", off: "Animations: off" },
  };
  let lang = root.lang.startsWith("es") ? "es" : "en";
  let T = UI[lang];
  let revealTitle = () => {}; // title word reveal, re-armed for titles not yet seen when the language changes
  let repark = () => {}; // set by the sheet stack, re-run when a language switch changes section heights
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  gsap.registerPlugin(ScrollTrigger);

  /* Split helpers */
  const splitWords = (el, text) => {
    el.setAttribute("aria-label", text);
    el.innerHTML = text.split(/\s+/).map((w) => `<span class="w" aria-hidden="true">${w}</span>`).join(" ");
  };
  $$("[data-chars]").forEach((el) => {
    el.innerHTML = [...el.textContent].map((c) => `<span class="ch">${c}</span>`).join("");
  });
  $$("[data-words]").forEach((el) => splitWords(el, el.textContent.trim()));

  /* Theme and motion preferences */
  const themeBtn = $("#theme"), themeLabel = $("#theme-label"), meta = $('meta[name="theme-color"]');
  const syncTheme = () => {
    const light = root.dataset.theme === "light";
    themeLabel.textContent = light ? T.dark : T.light;
    themeBtn.setAttribute("aria-label", light ? T.toDark : T.toLight);
    meta.content = light ? "#e4f5e8" : "#163832";
  };
  syncTheme();
  themeBtn.addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
    store("theme", root.dataset.theme);
    syncTheme();
  });
  /* Mobile menu */
  const nav = $(".nav"), burger = $("#burger");
  const setMenu = (open) => {
    nav.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", String(open));
    burger.setAttribute("aria-label", open ? T.close : T.menu);
  };
  burger.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
  $$(".nav__menu a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
  addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
  addEventListener("pointerdown", (e) => { if (!nav.contains(e.target)) setMenu(false); });

  const motionBtn = $("#motion");
  motionBtn.textContent = reduce ? T.off : T.on;
  motionBtn.setAttribute("aria-pressed", String(reduce));
  motionBtn.addEventListener("click", () => { store("motion", reduce ? "on" : "off"); location.reload(); });

  /* Smooth scroll */
  let lenis;
  if (!reduce) {
    lenis = new Lenis({ lerp: 0.1 });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  $$("[data-scroll]").forEach((a) =>
    a.addEventListener("click", (e) => {
      const t = $(a.getAttribute("href"));
      if (!t) return;
      e.preventDefault();
      const focus = () => { t.setAttribute("tabindex", "-1"); t.focus({ preventScroll: true }); };
      if (lenis) lenis.scrollTo(t, { duration: 1.4, onComplete: focus });
      else { t.scrollIntoView(); focus(); }
    })
  );

  /* Hero: letters react to the cursor with weight and width, smoothed per frame */
  const chars = $$(".name .ch");
  const state = chars.map(() => 0);
  let mx = -9999, my = -9999, usePointer = false;
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    usePointer = true; mx = e.clientX; my = e.clientY;
  });
  document.addEventListener("mouseleave", () => { mx = my = -9999; });
  const smooth = (x) => x * x * (3 - 2 * x);
  const heroTick = (time, dt) => {
    if (scrollY > innerHeight * 1.1) return;
    const reach = innerWidth * 0.26;
    const k = 1 - Math.exp(-dt / 1000 * 7);
    chars.forEach((c, i) => {
      let target;
      if (usePointer) {
        const r = c.getBoundingClientRect();
        const d = Math.hypot(mx - (r.left + r.width / 2), (my - (r.top + r.height / 2)) * 0.6);
        target = smooth(Math.max(0, 1 - d / reach));
      } else {
        target = (Math.sin(time * 1.1 + i * 0.55) + 1) / 2 * 0.7;
      }
      state[i] += (target - state[i]) * k;
      const t = state[i];
      c.style.fontVariationSettings = `"wght" ${(900 - t * 700).toFixed(1)}, "wdth" ${(62 + t * 63).toFixed(1)}`;
    });
  };
  if (!reduce) gsap.ticker.add(heroTick);

  /* Hero intro: one orchestrated moment */
  const intro = () => {
    if (reduce) return;
    gsap.set(".name", { visibility: "visible" });
    gsap.timeline({ defaults: { ease: "expo.out" } })
      .fromTo(chars, { yPercent: 118, rotate: 6 }, { yPercent: 0, rotate: 0, duration: 1.5, stagger: 0.045 })
      .to(".hero__top, .hero__bottom", { opacity: 1, duration: 1 }, 0.5);
  };
  document.fonts.ready.then(() => { intro(); ScrollTrigger.refresh(); });
  addEventListener("load", () => ScrollTrigger.refresh());
  $$("img[loading=lazy]").forEach((i) => i.removeAttribute("loading"));

  /* Sheets stack: each one parks when its bottom reaches the viewport and the next slides over it */
  if (!reduce) {
    const stack = $$(".expertise, .skills, .clients");
    const park = () => {
      const tops = stack.map((s) => Math.min(0, innerHeight - s.offsetHeight)); // read all, then write: one reflow
      stack.forEach((s, i) => { s.style.position = "sticky"; s.style.top = tops[i] + "px"; });
    };
    park();
    repark = park;
    let w = innerWidth;
    // iOS Safari fires resize when the address bar shows/hides; re-parking then makes the sheets jump
    addEventListener("resize", () => { if (innerWidth === w) return; w = innerWidth; park(); ScrollTrigger.refresh(); });
  }

  /* Nav turns dark over the light section */
  ScrollTrigger.create({ trigger: ".expertise", start: "top 40px", end: "bottom 40px", toggleClass: { targets: ".nav", className: "flip" } });

  /* Hero recedes while the next sheet slides over it */
  if (!reduce) {
    gsap.to(".hero__inner", {
      scale: 0.55, yPercent: -8, opacity: 0.25, ease: "none", // drifts away into the distance as About covers it
      scrollTrigger: { trigger: ".about", start: "top bottom", end: "top top", scrub: true },
    });
  }

  /* Parked sheets recede like the hero while the next one slides over them (Clients stays untransformed: its pinned title bar needs a fixed background) */
  if (!reduce) {
    [".expertise", ".skills", ".clients"].forEach((sel) => {
      const sheet = $(sel), next = sheet.nextElementSibling;
      const inner = document.createElement("div");
      inner.className = "sheet__in";
      inner.append(...sheet.childNodes);
      sheet.append(inner);
      const fx = sel === ".clients" ? {} : { scale: 0.92, yPercent: -6, transformOrigin: "50% 100%" };
      gsap.to(inner, { ...fx, ease: "none", scrollTrigger: { trigger: next, start: "top bottom", end: "top top", scrub: true } });
      gsap.to(inner, { opacity: 0, ease: "none", scrollTrigger: { trigger: next, start: "top bottom", end: "top 300px", scrub: true } });
    });
  }

  /* Once a sheet reaches the top of the viewport its rounded corners flatten as you keep scrolling */
  if (!reduce) {
    $$(".sheet").forEach((s) =>
      gsap.to(s, { "--r": "0px", ease: "none", scrollTrigger: { trigger: s, start: "top top", end: "+=400", scrub: true } })
    );
  }

  /* Scrubbed word reveal for the about statement, title words rise in */
  if (!reduce) {
    revealTitle = (t) => {
      t._rev = gsap.from($$(".w", t), {
        yPercent: 60, opacity: 0, rotate: 4, duration: 1, ease: "expo.out", stagger: 0.08,
        scrollTrigger: { trigger: t, start: "top 85%" },
      });
    };
    $$(".title").forEach(revealTitle);
    gsap.from(".row", { yPercent: 40, opacity: 0, clearProps: "opacity,transform", duration: 1, ease: "expo.out", stagger: 0.1, scrollTrigger: { trigger: ".rows", start: "top 80%" } });
    gsap.from(".client", { yPercent: 40, opacity: 0, clearProps: "opacity,transform", duration: 1, ease: "expo.out", stagger: 0.07, scrollTrigger: { trigger: ".client-list", start: "top 80%" } });
  }

  /* About: one pinned scene, DESIGNER scrambles into DEVELOPER as you scroll */
  const about = $("#about");
  const aboutWord = $(".about__word", about);
  const GLYPHS = "<>/{}[]=+*#%&01";
  let FROM, TO, slots, STEP;
  const initWord = () => {
    const words = [aboutWord.dataset.from, aboutWord.dataset.to];
    const n = Math.max(words[0].length, words[1].length);
    FROM = [...words[0].padEnd(n)].map((c) => c.trim()); TO = [...words[1].padEnd(n)].map((c) => c.trim());
    aboutWord.innerHTML = FROM.map((c) => `<span class="s" aria-hidden="true">${c}</span>`).join("");
    slots = $$(".s", aboutWord); STEP = 0.176 / (n - 1);
  };
  initWord();
  let lastP = 0;
  const phases = $$(".phase", about), steps = $$(".about__steps i", about);
  const yearsBox = $(".about__years", about), yearsNum = $("b", yearsBox), word = $(".about__word", about);
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const win = (p, a, b) => clamp((p - a) / (b - a));
  const paint = (p) => {
    lastP = p;
    slots.forEach((s, i) => {
      const lp = win(p, 0.3 + i * STEP, 0.42 + i * STEP);
      const next = lp <= 0 ? FROM[i] : lp >= 1 ? TO[i] : GLYPHS[(i * 5 + Math.floor(lp * 24)) % GLYPHS.length];
      if (s.textContent !== next) s.textContent = next;
    });
    word.style.fontVariationSettings = `"wght" ${(900 - 550 * win(p, 0.72, 1)).toFixed(1)}, "wdth" 100`;
    const vis = [1 - win(p, 0.26, 0.34), win(p, 0.34, 0.4) * (1 - win(p, 0.62, 0.68)), win(p, 0.68, 0.74)];
    phases.forEach((el, i) => {
      el.style.opacity = vis[i];
      el.style.transform = `translateY(${((i === 0 ? -1 : 1) * (i === 0 ? win(p, 0.26, 0.34) : 1 - vis[i]) * 36).toFixed(1)}px)`;
    });
    yearsBox.style.opacity = win(p, 0.28, 0.36);
    yearsNum.textContent = Math.round(12 * win(p, 0.3, 0.6));
    steps.forEach((el, i) => (el.style.transform = `scaleY(${clamp(p * 3 - i)})`));
  };
  if (reduce) {
    about.classList.add("about--static");
    paint(1);
  } else {
    let target = 0, cur = 0;
    ScrollTrigger.create({ trigger: about, start: "top top", end: "+=320%", pin: true, refreshPriority: 1, onUpdate: (s) => (target = s.progress) });
    gsap.ticker.add((t, dt) => {
      cur += (target - cur) * (1 - Math.exp(-dt / 1000 * 9));
      if (Math.abs(target - cur) > 0.0004) paint(cur);
    });
    paint(0);
  }

  /* Skills: hovering a field lights up its tools in the mixed cloud. No hover on touch or small screens: the fields become tabs. */
  const cloud = $(".cloud");
  const compact = matchMedia("(max-width: 820px), (hover: none)");
  const focusCat = (c) => {
    if (c) cloud.dataset.focus = c; else delete cloud.dataset.focus;
    $$(".field").forEach((f) => f.setAttribute("aria-pressed", String(f.dataset.cat === c)));
  };
  $$(".field").forEach((f) => {
    $$(`.cloud li[data-cat="${f.dataset.cat}"]`).forEach((li, i) => li.style.setProperty("--i", i));
    f.addEventListener("pointerenter", (e) => { if (!compact.matches && e.pointerType === "mouse") focusCat(f.dataset.cat); });
    f.addEventListener("pointerleave", (e) => { if (!compact.matches && e.pointerType === "mouse") focusCat(null); });
    f.addEventListener("focus", () => { if (!compact.matches) focusCat(f.dataset.cat); });
    f.addEventListener("blur", () => { if (!compact.matches) focusCat(null); });
    f.addEventListener("click", () => { if (compact.matches) focusCat(f.dataset.cat); });
  });
  const syncSkills = () => focusCat(compact.matches ? "dev" : null);
  syncSkills();
  compact.addEventListener("change", syncSkills);

  /* Clients: logo follows the cursor */
  const float = $(".float"), fimg = $("img", float);
  if (fine && !reduce) {
    gsap.set(float, { xPercent: -50, yPercent: -50, scale: 0.5 });
    const xTo = gsap.quickTo(float, "x", { duration: 0.55, ease: "power3" });
    const yTo = gsap.quickTo(float, "y", { duration: 0.55, ease: "power3" });
    const show = (t) => gsap.to(float, { opacity: t, scale: 0.5 + 0.5 * t, duration: 0.3, overwrite: "auto" });
    const list = $(".client-list");
    let cur;
    // Cursor height inside the row drives the logo: it grows in from the row's edge, is full at the middle and shrinks out toward the opposite edge
    list.addEventListener("pointermove", (e) => {
      xTo(e.clientX + 40); yTo(e.clientY);
      const c = e.target.closest(".client");
      if (!c) return;
      if (c !== cur) { cur = c; if (c.dataset.img) fimg.src = new URL(c.dataset.img, location.origin); /* absolute: the page URL may have switched to /es/ without a reload */ }
      const r = c.getBoundingClientRect();
      const k = Math.min(1, Math.min(e.clientY - r.top, r.bottom - e.clientY) / (r.height * 0.35));
      const t = c.dataset.img ? k * k * (3 - 2 * k) : 0;
      show(t);
    });
    list.addEventListener("pointerleave", () => { cur = null; show(0); });
  }

  /* Custom cursor: a dot that follows exactly and a ring that trails and grows over anything clickable */
  if (fine && !reduce) {
    root.classList.add("has-cursor");
    const cur = document.createElement("div");
    cur.className = "cur";
    cur.setAttribute("aria-hidden", "true");
    cur.innerHTML = "<i class=\"cur__ring\"></i><i class=\"cur__dot\"></i>";
    document.body.append(cur);
    const ring = $(".cur__ring", cur), dot = $(".cur__dot", cur);
    gsap.set([ring, dot], { xPercent: -50, yPercent: -50 });
    const rx = gsap.quickTo(ring, "x", { duration: 0.45, ease: "power3" }), ry = gsap.quickTo(ring, "y", { duration: 0.45, ease: "power3" });
    const dx = gsap.quickTo(dot, "x", { duration: 0.08, ease: "none" }), dy = gsap.quickTo(dot, "y", { duration: 0.08, ease: "none" });
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      cur.classList.add("on");
      rx(e.clientX); ry(e.clientY); dx(e.clientX); dy(e.clientY);
      cur.classList.toggle("hot", !!e.target.closest("a, button, .field"));
      cur.classList.toggle("hide", !!e.target.closest(".client"));
    });
    document.addEventListener("mouseleave", () => cur.classList.remove("on"));
    addEventListener("pointerdown", () => cur.classList.add("down"));
    addEventListener("pointerup", () => cur.classList.remove("down"));
  }

  /* Magnetic email */
  const mail = $(".mail");
  if (fine && !reduce) {
    const mx2 = gsap.quickTo(mail, "x", { duration: 0.6, ease: "power3" });
    const my2 = gsap.quickTo(mail, "y", { duration: 0.6, ease: "power3" });
    mail.addEventListener("pointermove", (e) => {
      const r = mail.getBoundingClientRect();
      mx2((e.clientX - (r.left + r.width / 2)) * 0.06);
      my2((e.clientY - (r.top + r.height / 2)) * 0.2);
    });
    mail.addEventListener("pointerleave", () => { mx2(0); my2(0); });
  }
  /* Live language switch: the other language is fetched on first use, so the initial load stays untouched. The URL does not change. */
  let dict;
  const setLang = async (l, push = true) => {
    if (l === lang) return;
    try { dict = dict || (await (await fetch("/assets/i18n.json")).json()); } catch (e) { return; }
    const d = dict[l];
    lang = l; T = UI[l];
    root.lang = d.htmlLang;
    $$("[data-i18n]").forEach((el) => {
      const txt = d.t[el.dataset.i18n];
      if (el.hasAttribute("data-words")) {
        const seen = el._rev && el._rev.progress() > 0;
        if (el._rev) { el._rev.scrollTrigger.kill(); el._rev.kill(); }
        splitWords(el, txt);
        if (!seen && !reduce) revealTitle(el);
      } else el.innerHTML = txt;
    });
    $$("[data-i18n-a]").forEach((el) => el.setAttribute("aria-label", d.a[el.dataset.i18nA]));
    $(".lang").innerHTML = d.lang;
    aboutWord.dataset.from = d.about.from; aboutWord.dataset.to = d.about.to; aboutWord.setAttribute("aria-label", d.about.label);
    initWord(); paint(lastP);
    Object.entries(d.head).forEach(([sel, v]) => { if (sel === "title") document.title = v; else { const m = $(sel); if (m) m.content = v; } });
    syncTheme();
    motionBtn.textContent = reduce ? T.off : T.on;
    setMenu(nav.classList.contains("open"));
    store("lang", l);
    history[push ? "pushState" : "replaceState"]({ lang: l }, "", l === "es" ? "/es/" : "/");
    repark();
    ScrollTrigger.refresh();
  };
  $(".nav").addEventListener("click", (e) => {
    const a = e.target.closest(".lang a");
    if (!a) return;
    e.preventDefault();
    setLang(a.hreflang.startsWith("es") ? "es" : "en");
  });
  $(".nav").addEventListener("pointerover", (e) => { if (e.target.closest(".lang a") && !dict) fetch("/assets/i18n.json").then((r) => r.json()).then((j) => (dict = j)).catch(() => {}); }, { once: true });
  addEventListener("popstate", () => setLang(location.pathname.startsWith("/es") ? "es" : "en", false));
  try { if (!root.lang.startsWith("es") && localStorage.getItem("lang") === "es") setLang("es", false); } catch (e) {}
})();
