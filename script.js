(() => {
  const root = document.documentElement;
  root.classList.add('js');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  const motion = hasGSAP && !reduced;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  $('#year').textContent = new Date().getFullYear();

  /* ---------------- Smooth scroll (Lenis) ---------------- */
  let lenis = null;
  if (motion && typeof window.Lenis !== 'undefined') {
    lenis = new window.Lenis({ duration: 1.25, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  const scrollToTarget = (target) => {
    const el = typeof target === 'string' ? $(target) : target;
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset: el.id === 'hero' ? 0 : -10, duration: 1.6 });
    else el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  };
  $$('[data-scroll]').forEach((a) =>
    a.addEventListener('click', (e) => {
      const href = a.getAttribute('href');
      if (!href || !href.startsWith('#')) return;
      e.preventDefault();
      setMenu(false);
      scrollToTarget(href);
    })
  );

  /* ---------------- Nav ---------------- */
  const nav = $('.nav');
  const burger = $('#burger');
  const links = $('#navLinks');
  function setMenu(open) {
    links.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
  }
  burger.addEventListener('click', () => setMenu(!links.classList.contains('is-open')));

  let lastY = 0;
  const onScroll = (y) => {
    const goingDown = y > lastY && y > 400;
    nav.classList.toggle('is-hidden', goingDown && !links.classList.contains('is-open'));
    lastY = y;
  };
  if (lenis) lenis.on('scroll', ({ scroll }) => onScroll(scroll));
  else window.addEventListener('scroll', () => onScroll(window.scrollY), { passive: true });

  // Active section highlight
  const navAnchors = $$('.nav__links a');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        navAnchors.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === '#' + e.target.id));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    navAnchors.forEach((a) => { const s = $(a.getAttribute('href')); if (s) io.observe(s); });
  }

  /* ---------------- Cursor, magnetic, spotlight ---------------- */
  if (finePointer && !reduced) {
    const cursor = $('.cursor');
    const dot = $('.cursor__dot');
    const ring = $('.cursor__ring');
    let mx = -100, my = -100, rx = -100, ry = -100;
    window.addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; dot.style.transform = `translate(${mx}px, ${my}px)`; });
    (function loop() {
      rx += (mx - rx) * 0.16; ry += (my - ry) * 0.16;
      ring.style.transform = `translate(${rx}px, ${ry}px)`;
      requestAnimationFrame(loop);
    })();
    document.addEventListener('pointerover', (e) => cursor.classList.toggle('is-hover', !!e.target.closest('a, button, label, .chips span')));

    $$('.magnetic').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * 0.3;
        const y = (e.clientY - r.top - r.height / 2) * 0.4;
        el.style.transform = `translate(${x}px, ${y}px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  }
  $$('.spot').forEach((el) =>
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
    })
  );

  /* ---------------- Hero canvas: reactive dot field ---------------- */
  (function heroField() {
    const canvas = $('#heroCanvas');
    if (!canvas || reduced) return;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w, h, pts = [], visible = true;
    const mouse = { x: -9999, y: -9999 };
    const GAP = 34;
    function resize() {
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pts = [];
      for (let y = GAP / 2; y < h; y += GAP) for (let x = GAP / 2; x < w; x += GAP) pts.push({ x, y, ox: x, oy: y });
    }
    resize();
    window.addEventListener('resize', resize);
    canvas.parentElement.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; });
    canvas.parentElement.addEventListener('pointerleave', () => { mouse.x = mouse.y = -9999; });
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
    let t = 0;
    (function draw() {
      requestAnimationFrame(draw);
      if (!visible) return;
      t += 0.012;
      ctx.clearRect(0, 0, w, h);
      for (const p of pts) {
        const wave = Math.sin(p.ox * 0.008 + t) * Math.cos(p.oy * 0.01 + t * 0.8);
        const dx = p.ox - mouse.x, dy = p.oy - mouse.y;
        const dist = Math.hypot(dx, dy);
        const force = Math.max(0, 1 - dist / 180);
        const tx = p.ox + (dx / (dist || 1)) * force * 40;
        const ty = p.oy + (dy / (dist || 1)) * force * 40 + wave * 6;
        p.x += (tx - p.x) * 0.12; p.y += (ty - p.y) * 0.12;
        const a = 0.12 + (wave + 1) * 0.12 + force * 0.8;
        const r = 1 + force * 1.8;
        ctx.fillStyle = force > 0.05 ? `rgba(94,240,255,${a})` : `rgba(160,175,210,${a})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.283); ctx.fill();
      }
    })();
  })();

  /* ---------------- Form → /api/lead → Telegram ---------------- */
  const form = $('#joinForm');
  const msg = $('#formMsg');
  const submitBtn = form.querySelector('button[type="submit"]');
  const submitLabel = submitBtn.querySelector('.btn__label');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    let ok = true;
    form.querySelectorAll('[required]').forEach((input) => {
      const bad = !input.value.trim();
      input.classList.toggle('is-invalid', bad);
      if (bad) ok = false;
    });
    msg.classList.toggle('is-error', !ok);
    if (!ok) { msg.textContent = window.I18N.t('form.invalid'); return; }

    const payload = Object.fromEntries(new FormData(form).entries());
    const roleInput = form.querySelector('input[name="role"]:checked');
    const roleLabel = roleInput && roleInput.closest('label').querySelector('span');
    if (roleLabel) payload.role = roleLabel.textContent.trim();
    const name = String(payload.name).trim();
    submitBtn.disabled = true;
    submitLabel.textContent = window.I18N.t('form.sending');
    msg.textContent = '';
    try {
      const res = await fetch('/api/lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error || res.status);
      msg.textContent = window.I18N.t('form.thanks', { name });
      form.reset();
      if (motion) gsap.fromTo(form, { scale: 0.98 }, { scale: 1, duration: 0.8, ease: 'elastic.out(1, .5)' });
    } catch {
      msg.classList.add('is-error');
      msg.textContent = window.I18N.t('form.error');
    } finally {
      submitBtn.disabled = false;
      submitLabel.textContent = window.I18N.t('form.submit');
    }
  });

  /* ---------------- Without GSAP / reduced motion: show everything ---------------- */
  const loader = $('#loader');
  if (!motion) {
    loader && loader.remove();
    return;
  }

  /* ================= GSAP animations ================= */
  gsap.registerPlugin(ScrollTrigger);
  if (lenis) lenis.stop();

  // Split manifest into words
  function splitManifest() {
    $$('[data-words]').forEach((el) => {
      el.innerHTML = el.textContent.trim().split(/\s+/).map((word) => `<span class="w">${word}</span>`).join(' ');
    });
  }
  splitManifest();
  window.__resplitWords = () => {
    splitManifest();
    const previous = ScrollTrigger.getById('manifest-words');
    if (previous) previous.kill();
    gsap.to('.manifest__text .w', {
      opacity: 1, stagger: 0.1, ease: 'none',
      scrollTrigger: { id: 'manifest-words', trigger: '.manifest', start: 'top 70%', end: 'bottom 60%', scrub: true },
    });
    ScrollTrigger.refresh();
  };

  // Initial hidden states (set before the loader leaves)
  gsap.set('.hero__title .line > span', { yPercent: 115 });
  gsap.set('.hero__tag, [data-fade]', { autoAlpha: 0, y: 30 });
  gsap.set('.hero .marquee', { yPercent: 100 });

  /* ---- Loader → intro ---- */
  const count = $('#loaderCount');
  const bar = $('#loaderBar');
  const counter = { v: 0 };
  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
  const intro = gsap.timeline({ paused: true });
  intro
    .to(loader, { yPercent: -100, duration: 1.1, ease: 'expo.inOut' })
    .to('.hero__title .line > span', { yPercent: 0, duration: 1.3, ease: 'expo.out', stagger: 0.09 }, '-=.45')
    .to('.hero__tag', { autoAlpha: 1, y: 0, duration: 0.9, ease: 'expo.out' }, '<.1')
    .to('.hero [data-fade]', { autoAlpha: 1, y: 0, duration: 1, ease: 'expo.out', stagger: 0.1 }, '<.25')
    .to('.hero .marquee', { yPercent: 0, duration: 1, ease: 'expo.out' }, '<.2')
    .from('.nav', { autoAlpha: 0, duration: 1, ease: 'power2.out' }, '<')
    .add(() => { loader.remove(); lenis && lenis.start(); ScrollTrigger.refresh(); });

  gsap.to(counter, {
    v: 100, duration: 1.4, ease: 'power2.inOut',
    onUpdate: () => {
      const v = Math.round(counter.v);
      count.textContent = String(v).padStart(2, '0');
      bar.style.width = v + '%';
    },
    onComplete: () => fontsReady.then(() => intro.play()),
  });

  /* ---- Hero parallax out ---- */
  gsap.to('.hero__content', {
    yPercent: 30, autoAlpha: 0.2, ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
  });

  /* ---- Scroll progress ---- */
  gsap.to('#progressBar', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });

  /* ---- Manifest words light up ---- */
  gsap.to('.manifest__text .w', {
    opacity: 1, stagger: 0.1, ease: 'none',
    scrollTrigger: { id: 'manifest-words', trigger: '.manifest', start: 'top 70%', end: 'bottom 60%', scrub: true },
  });

  /* ---- Headings reveal ---- */
  $$('[data-reveal]').forEach((el) => {
    gsap.from(el, {
      y: 80, autoAlpha: 0, clipPath: 'inset(0 0 100% 0)', duration: 1.3, ease: 'expo.out',
      scrollTrigger: { trigger: el, start: 'top 85%' },
    });
  });
  $$('[data-fade]').forEach((el) => {
    if (el.closest('.hero')) return;
    gsap.to(el, { autoAlpha: 1, y: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
  });

  /* ---- Cards ---- */
  gsap.set('[data-card]', { autoAlpha: 0, y: 80, scale: 0.96 });
  ScrollTrigger.batch('[data-card]', {
    start: 'top 90%',
    onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, y: 0, scale: 1, duration: 1.2, ease: 'expo.out', stagger: 0.1, overwrite: true }),
  });

  /* ---- Image parallax ---- */
  $$('[data-parallax]').forEach((img) => {
    gsap.fromTo(img, { yPercent: -8 }, { yPercent: 8, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  /* ---- Space band ---- */
  gsap.fromTo('.space__img img', { scale: 1.35 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.space', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.from('.space__content > *', {
    y: 60, autoAlpha: 0, stagger: 0.12, duration: 1.2, ease: 'expo.out',
    scrollTrigger: { trigger: '.space', start: 'top 55%' },
  });

  /* ---- Responsive pieces ---- */
  const mm = gsap.matchMedia();

  mm.add('(min-width: 761px)', () => {
    // Horizontal events
    const section = $('.hscroll');
    const track = $('.hscroll__track');
    const distance = () => track.scrollWidth - window.innerWidth;
    const tween = gsap.to(track, {
      x: () => -distance(), ease: 'none',
      scrollTrigger: { trigger: section, start: 'top top', end: () => '+=' + distance(), pin: true, scrub: 1, invalidateOnRefresh: true, anticipatePin: 1 },
    });
    $$('.event', track).forEach((card) => {
      gsap.from(card, {
        rotate: 6, y: 80, autoAlpha: 0.2, ease: 'none',
        scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left 100%', end: 'left 55%', scrub: true },
      });
      const img = card.querySelector('img');
      gsap.fromTo(img, { xPercent: -6 }, { xPercent: 6, ease: 'none', scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } });
    });
    gsap.from('.hscroll__end .h2', {
      scale: 0.6, autoAlpha: 0, ease: 'none',
      scrollTrigger: { trigger: '.hscroll__end', containerAnimation: tween, start: 'left 95%', end: 'left 50%', scrub: true },
    });

    // Path line
    const steps = $$('.path__step');
    gsap.to('#pathFill', {
      scaleX: 1, ease: 'none',
      scrollTrigger: {
        trigger: '.path', start: 'top 80%', end: 'top 35%', scrub: true,
        onUpdate: (st) => steps.forEach((s, i) => s.classList.toggle('is-on', st.progress >= i / (steps.length - 1) - 0.02)),
      },
    });
  });
  mm.add('(max-width: 760px)', () => {
    $$('.path__step').forEach((s) => ScrollTrigger.create({ trigger: s, start: 'top 80%', onEnter: () => s.classList.add('is-on') }));
    gsap.utils.toArray('.event').forEach((c) => gsap.from(c, { y: 60, autoAlpha: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: c, start: 'top 88%' } }));
  });

  /* ---- Career media: expanding window ---- */
  gsap.fromTo('#careerMedia',
    { clipPath: 'inset(12% 14% 12% 14% round 28px)' },
    { clipPath: 'inset(0% 0% 0% 0% round 28px)', ease: 'none', scrollTrigger: { trigger: '#careerMedia', start: 'top 90%', end: 'center 55%', scrub: true } });
  gsap.fromTo('#careerMedia img', { scale: 1.35 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '#careerMedia', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.from('#careerMedia figcaption', { y: 40, autoAlpha: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '#careerMedia', start: 'center 70%' } });
  gsap.from('.path__step', { y: 40, autoAlpha: 0, stagger: 0.12, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '.path', start: 'top 85%' } });

  /* ---- Matrix rows ---- */
  gsap.from('[data-row]', {
    x: -60, autoAlpha: 0, stagger: 0.12, duration: 1.1, ease: 'expo.out',
    scrollTrigger: { trigger: '.matrix', start: 'top 80%' },
  });

  /* ---- Ring + counter ---- */
  const num = $('[data-count]');
  gsap.set('#ringFg', { strokeDashoffset: 553 });
  ScrollTrigger.create({
    trigger: '#ring', start: 'top 75%', once: true,
    onEnter: () => {
      gsap.to('#ringFg', { strokeDashoffset: 0, duration: 2.2, ease: 'expo.inOut' });
      const c = { v: 0 };
      gsap.to(c, { v: Number(num.dataset.count), duration: 2.2, ease: 'expo.inOut', onUpdate: () => { num.textContent = Math.round(c.v); } });
    },
  });
  gsap.from('#ring', { scale: 0.85, rotate: -20, autoAlpha: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '#ring', start: 'top 85%' } });

  /* ---- Footer fill ---- */
  gsap.to('.footer__big', { backgroundSize: '100% 100%', ease: 'none', scrollTrigger: { trigger: '.footer', start: 'top bottom', end: 'bottom bottom', scrub: true } });

  window.addEventListener('load', () => ScrollTrigger.refresh());
})();
