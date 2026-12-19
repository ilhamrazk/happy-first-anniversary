(() => {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const PHOTOS = window.PHOTOS || [];
  const thumb = (id) => `assets/photos/thumb/${id}.jpg`;
  const full = (id) => `assets/photos/full/${id}.jpg`;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const captions = {}; // id -> caption (from chapters)

  /* ---------------------------------------------------------
     Audio + players
     --------------------------------------------------------- */
  const audio = $("#song");
  const mini = $("#mini");
  const song = $("#song-section");
  const fill = $("#progressFill");
  const bar = $("#progressBar");
  const tCur = $("#tCur");
  const tDur = $("#tDur");
  let fadeTimer;

  const fmt = (s) => {
    if (!isFinite(s)) return "0:00";
    const m = Math.floor(s / 60);
    return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  };

  function play(fadeIn = false) {
    clearInterval(fadeTimer);
    if (fadeIn) {
      audio.volume = 0;
      fadeTimer = setInterval(() => {
        audio.volume = Math.min(1, audio.volume + 0.04);
        if (audio.volume >= 1) clearInterval(fadeTimer);
      }, 120);
    } else {
      audio.volume = 1;
    }
    return audio.play().catch(() => {});
  }
  const toggle = () => (audio.paused ? play() : audio.pause());

  function syncState() {
    const playing = !audio.paused;
    mini.classList.toggle("is-playing", playing);
    song.classList.toggle("is-playing", playing);
  }
  audio.addEventListener("play", syncState);
  audio.addEventListener("pause", syncState);
  audio.addEventListener("loadedmetadata", () => (tDur.textContent = fmt(audio.duration)));
  audio.addEventListener("timeupdate", () => {
    const p = audio.duration ? audio.currentTime / audio.duration : 0;
    fill.style.width = `${p * 100}%`;
    tCur.textContent = fmt(audio.currentTime);
  });

  $("#bigPlay").addEventListener("click", toggle);
  $("#miniPlay").addEventListener("click", toggle);

  function seek(e) {
    if (!audio.duration) return;
    const r = bar.getBoundingClientRect();
    const x = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
    audio.currentTime = Math.max(0, Math.min(1, x / r.width)) * audio.duration;
  }
  bar.addEventListener("click", seek);

  if ("mediaSession" in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: "Until I Found You",
      artist: "Stephen Sanchez",
      album: "Our First Anniversary",
      artwork: [{ src: thumb("87"), sizes: "560x747", type: "image/jpeg" }],
    });
    navigator.mediaSession.setActionHandler("play", () => play());
    navigator.mediaSession.setActionHandler("pause", () => audio.pause());
  }

  /* ---------------------------------------------------------
     Intro envelope
     --------------------------------------------------------- */
  const intro = $("#intro");
  const envelope = $("#openBtn");
  let opened = false;

  envelope.addEventListener("click", () => {
    if (opened) return;
    opened = true;
    envelope.classList.add("is-open");
    intro.classList.add("is-opening");
    play(true); // must start inside the click for mobile browsers
    burst(window.innerWidth / 2, window.innerHeight / 2, 14);
    setTimeout(() => {
      intro.classList.add("is-gone");
      document.body.classList.remove("is-locked");
      window.scrollTo(0, 0);
      mini.classList.add("is-shown");
      observeReveals();
    }, reduceMotion ? 200 : 1900);
  });

  /* ---------------------------------------------------------
     Film strip
     --------------------------------------------------------- */
  const stripIds = {
    left: ["02", "05", "09", "13", "17", "22", "26", "29", "33", "38", "41", "44", "47", "51", "56", "59"],
    right: ["62", "64", "66", "68", "71", "74", "77", "79", "81", "83", "86", "88", "10", "14", "20", "34"],
  };
  $$(".strip__row").forEach((row) => {
    const ids = stripIds[row.dataset.dir];
    const html = ids
      .map((id) => `<div class="frame" data-open="${id}"><img src="${thumb(id)}" alt="" loading="lazy" decoding="async"></div>`)
      .join("");
    row.innerHTML = html + html; // duplicated for a seamless loop
  });

  /* ---------------------------------------------------------
     Chapter polaroids
     --------------------------------------------------------- */
  const rot = [-6, 4, -3, 7, -5, 3, -8, 5];
  const offs = ["0px", "18px", "-6px", "12px", "-4px", "22px"];
  $$(".chapter__photos").forEach((box) => {
    const items = box.dataset.photos.split(/,(?=\d{2}:)/).map((s) => {
      const i = s.indexOf(":");
      return [s.slice(0, i), s.slice(i + 1)];
    });
    box.innerHTML = items
      .map(([id, cap], i) => {
        captions[id] = cap;
        return `<figure class="polaroid reveal" data-open="${id}" style="--r:${rot[(i + id.charCodeAt(1)) % rot.length]}deg;--y:${offs[i % offs.length]};--tr:${i % 2 ? 4 : -4}deg">
          <img src="${thumb(id)}" alt="${cap}" loading="lazy" decoding="async">
          <figcaption>${cap}</figcaption>
        </figure>`;
      })
      .join("");
  });
  $$(".hero__collage .polaroid").forEach((p) => (captions[p.dataset.open] = $("figcaption", p).textContent));

  /* ---------------------------------------------------------
     Masonry gallery
     --------------------------------------------------------- */
  const masonry = $("#masonry");
  const tmp = document.createElement("div");
  tmp.innerHTML = PHOTOS.map(
    ([id, w, h], i) =>
      `<figure class="tile" data-open="${id}" style="--r:${[-1.5, 1, -0.5, 1.5, 0.5][i % 5]}deg">
        <img src="${thumb(id)}" width="${w}" height="${h}" alt="Memori ${Number(id)}" loading="lazy" decoding="async">
        <span>no. ${id}</span>
      </figure>`
  ).join("");
  const tiles = [...tmp.children];
  let colCount = 0;

  // Fill columns left-to-right, always into the shortest one, so photos keep their order across rows.
  function layoutMasonry() {
    const n = innerWidth >= 1040 ? 4 : innerWidth >= 640 ? 3 : 2;
    if (n === colCount) return;
    colCount = n;
    const cols = Array.from({ length: n }, () => {
      const d = document.createElement("div");
      d.className = "masonry__col";
      return d;
    });
    const heights = new Array(n).fill(0);
    tiles.forEach((t, i) => {
      const [, w, h] = PHOTOS[i];
      const k = heights.indexOf(Math.min(...heights));
      cols[k].appendChild(t);
      heights[k] += h / w + 0.12;
    });
    masonry.replaceChildren(...cols);
  }
  layoutMasonry();
  addEventListener("resize", layoutMasonry);

  /* ---------------------------------------------------------
     Reveal on scroll (+ stagger) & counters
     --------------------------------------------------------- */
  function countUp(el) {
    const end = Number(el.dataset.count);
    const dur = 1600;
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function observeReveals() {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          const el = en.target;
          const isTile = el.classList.contains("tile");
          const idx = isTile ? tiles.indexOf(el) : [...el.parentElement.children].filter((c) => c.classList.contains("reveal")).indexOf(el);
          const delay = isTile ? (idx % colCount) * 90 : Math.min(Math.max(0, idx), 6) * 110;
          el.style.transitionDelay = `${delay}ms`;
          el.classList.add("is-in");
          setTimeout(() => (el.style.transitionDelay = ""), delay + 1100);
          $$("[data-count]", el).forEach(countUp);
          io.unobserve(el);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
    );
    $$(".reveal, .tile").forEach((el) => io.observe(el));
  }

  /* ---------------------------------------------------------
     Lightbox
     --------------------------------------------------------- */
  const lb = $("#lightbox");
  const lbImg = $("#lbImg");
  const lbCap = $("#lbCap");
  const order = PHOTOS.map((p) => p[0]);
  let cur = 0;

  function show(i) {
    cur = (i + order.length) % order.length;
    const id = order[cur];
    lbImg.src = thumb(id); // instant
    const hi = new Image();
    hi.onload = () => order[cur] === id && (lbImg.src = hi.src);
    hi.src = full(id);
    lbCap.textContent = captions[id] || `memory no. ${id}`;
    [1, -1].forEach((d) => (new Image().src = thumb(order[(cur + d + order.length) % order.length])));
  }
  function openLb(id) {
    show(Math.max(0, order.indexOf(id)));
    lb.hidden = false;
    requestAnimationFrame(() => lb.classList.add("is-open"));
    document.documentElement.style.overflow = "hidden";
  }
  function closeLb() {
    lb.classList.remove("is-open");
    document.documentElement.style.overflow = "";
    setTimeout(() => (lb.hidden = true), 350);
  }

  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-open]");
    if (t && !lb.contains(t)) openLb(t.dataset.open);
  });
  $("#lbClose").addEventListener("click", closeLb);
  $("#lbPrev").addEventListener("click", () => show(cur - 1));
  $("#lbNext").addEventListener("click", () => show(cur + 1));
  lb.addEventListener("click", (e) => e.target === lb && closeLb());
  document.addEventListener("keydown", (e) => {
    if (lb.hidden) return;
    if (e.key === "Escape") closeLb();
    if (e.key === "ArrowLeft") show(cur - 1);
    if (e.key === "ArrowRight") show(cur + 1);
  });
  let sx = null;
  lb.addEventListener("touchstart", (e) => (sx = e.touches[0].clientX), { passive: true });
  lb.addEventListener("touchend", (e) => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 45) show(cur + (dx < 0 ? 1 : -1));
    sx = null;
  });

  /* ---------------------------------------------------------
     Replay
     --------------------------------------------------------- */
  $("#replayBtn").addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

  /* ---------------------------------------------------------
     Tap hearts
     --------------------------------------------------------- */
  function burst(x, y, n = 5) {
    if (reduceMotion) return;
    for (let i = 0; i < n; i++) {
      const h = document.createElement("span");
      h.className = "tap-heart";
      h.textContent = Math.random() > 0.3 ? "♥" : "♡";
      h.style.left = `${x}px`;
      h.style.top = `${y}px`;
      h.style.fontSize = `${12 + Math.random() * 16}px`;
      h.style.setProperty("--dx", `${(Math.random() - 0.5) * 120}px`);
      h.style.setProperty("--rot", `${(Math.random() - 0.5) * 60}deg`);
      h.style.animationDelay = `${Math.random() * 120}ms`;
      document.body.appendChild(h);
      setTimeout(() => h.remove(), 1400);
    }
  }
  document.addEventListener("pointerdown", (e) => {
    if (!opened || !lb.hidden || e.target.closest("button, a, [data-open], .progress")) return;
    burst(e.clientX, e.clientY, 4);
  });

  /* ---------------------------------------------------------
     Falling petals
     --------------------------------------------------------- */
  const cv = $("#petals");
  const ctx = cv.getContext("2d");
  let W, H, dpr;
  const colors = ["#e7b7b4", "#d9969a", "#f0cfc6", "#c7838a", "#e9c7a8"];
  const petals = [];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = cv.width = innerWidth * dpr;
    H = cv.height = innerHeight * dpr;
    cv.style.width = `${innerWidth}px`;
    cv.style.height = `${innerHeight}px`;
  }
  function makePetal(initial) {
    return {
      x: Math.random() * W,
      y: initial ? Math.random() * H : -20 * dpr,
      s: (6 + Math.random() * 8) * dpr,
      vy: (0.35 + Math.random() * 0.6) * dpr,
      vx: (Math.random() - 0.5) * 0.4 * dpr,
      a: Math.random() * Math.PI * 2,
      va: (Math.random() - 0.5) * 0.02,
      sw: Math.random() * Math.PI * 2,
      c: colors[(Math.random() * colors.length) | 0],
      o: 0.35 + Math.random() * 0.4,
    };
  }
  function drawPetal(p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.a);
    ctx.globalAlpha = p.o;
    ctx.fillStyle = p.c;
    ctx.beginPath();
    ctx.moveTo(0, -p.s);
    ctx.bezierCurveTo(p.s * 0.9, -p.s * 0.6, p.s * 0.7, p.s * 0.6, 0, p.s);
    ctx.bezierCurveTo(-p.s * 0.7, p.s * 0.6, -p.s * 0.9, -p.s * 0.6, 0, -p.s);
    ctx.fill();
    ctx.restore();
  }
  function tick() {
    ctx.clearRect(0, 0, W, H);
    petals.forEach((p, i) => {
      p.sw += 0.012;
      p.x += p.vx + Math.sin(p.sw) * 0.5 * dpr;
      p.y += p.vy;
      p.a += p.va;
      if (p.y > H + 30 * dpr) petals[i] = makePetal(false);
      drawPetal(p);
    });
    requestAnimationFrame(tick);
  }
  if (!reduceMotion) {
    resize();
    const count = innerWidth < 640 ? 14 : 24;
    for (let i = 0; i < count; i++) petals.push(makePetal(true));
    addEventListener("resize", resize);
    requestAnimationFrame(tick);
  }

  /* ---------------------------------------------------------
     Hero collage tilt (desktop pointer)
     --------------------------------------------------------- */
  const collage = $("#heroCollage");
  if (window.matchMedia("(pointer: fine)").matches && !reduceMotion) {
    addEventListener("mousemove", (e) => {
      const x = e.clientX / innerWidth - 0.5;
      const y = e.clientY / innerHeight - 0.5;
      collage.style.transform = `translate(${x * 14}px, ${y * 14}px)`;
    });
    collage.style.transition = "transform .6s cubic-bezier(.2,.7,.2,1)";
  }
})();
