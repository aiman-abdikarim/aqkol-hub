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
  const SLIDE_IDS = ['hero', 'manifest', 'about', 'goals', 'space', 'events', 'career', 'partners', 'impact', 'join'];
  const DECK_NAV_OFFSET = -92;
  const SLIDE_SCROLL = {
    hero: { offset: 0 },
    manifest: { selector: '.tag', offset: DECK_NAV_OFFSET },
    about: { selector: '.head .tag', offset: DECK_NAV_OFFSET },
    goals: { offset: -20 },
    space: { offset: -12 },
    events: { offset: -12 },
    career: { selector: '.head .tag', offset: DECK_NAV_OFFSET },
    partners: { selector: '.head .tag', offset: DECK_NAV_OFFSET },
    impact: { offset: -20 },
    join: { selector: '.join__tag', offset: DECK_NAV_OFFSET },
  };

  const scrollToSlide = (el) => {
    if (!el) return;
    const slide = SLIDE_SCROLL[el.id] || { offset: -16 };
    let target = el;
    if (slide.selector) {
      const focus = el.querySelector(slide.selector);
      if (focus) target = focus;
    }
    const offset = slide.offset ?? -16;
    const duration = reduced ? 0 : 1.35;
    if (lenis) lenis.scrollTo(target, { offset, duration });
    else target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };
  const scrollToTarget = (target) => {
    scrollToSlide(typeof target === 'string' ? $(target) : target);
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

  /* ---------------- Presentation deck (prev / next section) ---------------- */
  (function deckNav() {
    const deck = $('#deckNav');
    const back = $('#deckBack');
    const next = $('#deckNext');
    const currentEl = $('#deckCurrent');
    const totalEl = $('#deckTotal');
    const slides = SLIDE_IDS.map((id) => document.getElementById(id)).filter(Boolean);
    if (!deck || !back || !next || slides.length < 2) return;

    const showDeck = () => deck.classList.add('deck-nav--ready');
    if (totalEl) totalEl.textContent = String(slides.length);

    let active = 0;
    let locked = false;
    let lockTimer = 0;

    const updateUi = () => {
      back.disabled = active === 0;
      next.disabled = active === slides.length - 1;
      if (currentEl) currentEl.textContent = String(active + 1);
    };

    const go = (index) => {
      const nextIndex = Math.max(0, Math.min(slides.length - 1, index));
      if (nextIndex === active && locked) return;
      active = nextIndex;
      updateUi();
      locked = true;
      clearTimeout(lockTimer);
      scrollToSlide(slides[active]);
      lockTimer = window.setTimeout(() => { locked = false; }, reduced ? 80 : 1450);
    };

    back.addEventListener('click', () => go(active - 1));
    next.addEventListener('click', () => go(active + 1));

    const ratios = new Map();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => ratios.set(entry.target, entry.intersectionRatio));
      if (locked) return;
      let bestIndex = active;
      let bestRatio = 0;
      slides.forEach((slide, index) => {
        const ratio = ratios.get(slide) ?? 0;
        if (ratio > bestRatio) {
          bestRatio = ratio;
          bestIndex = index;
        }
      });
      if (bestRatio > 0.22 && bestIndex !== active) {
        active = bestIndex;
        updateUi();
      }
    }, { threshold: [0, 0.12, 0.28, 0.45, 0.62, 0.8], rootMargin: '-10% 0px -40% 0px' });
    slides.forEach((slide) => io.observe(slide));

    updateUi();
    if (!motion) showDeck();
    else window.__showDeckNav = showDeck;
  })();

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

  /* ---------------- Digit trail ---------------- */
  const digitCanvas = $('#digitRain');
  let digitRain = null;
  let lastDigitAt = 0;
  let lastDigitX = 0;
  let lastDigitY = 0;
  const canDigitRain = !reduced && digitCanvas && window.matchMedia('(hover: hover)').matches;

  if (canDigitRain) {
    const ctx = digitCanvas.getContext('2d');
    const pool = [];
    const digits = '0123456789';
    const palette = ['94,240,255', '79,139,255', '162,107,255'];
    const max = 90;
    let width = 0;
    let height = 0;

    const resizeDigits = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      digitCanvas.width = Math.floor(width * dpr);
      digitCanvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resizeDigits();
    window.addEventListener('resize', resizeDigits);
    root.classList.add('digit-rain-on');

    digitRain = {
      spawn(x, y, amount) {
        for (let i = 0; i < amount; i++) {
          if (pool.length >= max) pool.shift();
          pool.push({
            x: x + (Math.random() - 0.5) * 32,
            y: y + (Math.random() - 0.5) * 18,
            vx: (Math.random() - 0.5) * 0.85,
            vy: 1.8 + Math.random() * 3.2,
            char: digits[Math.random() * digits.length | 0],
            life: 1,
            decay: 0.008 + Math.random() * 0.012,
            size: 12 + Math.random() * 14,
            rgb: palette[Math.random() * palette.length | 0],
            spin: (Math.random() - 0.5) * 0.05,
          });
        }
      },
    };

    (function tickDigits() {
      ctx.clearRect(0, 0, width, height);
      for (let i = pool.length - 1; i >= 0; i--) {
        const p = pool[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.06;
        p.vx *= 0.99;
        p.life -= p.decay;
        if (p.life <= 0 || p.y > height + 48) {
          pool.splice(i, 1);
          continue;
        }
        const alpha = Math.min(1, p.life * 1.05);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.spin * (1 - p.life));
        ctx.font = `600 ${p.size}px "JetBrains Mono", ui-monospace, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = `rgba(${p.rgb}, ${alpha * 0.7})`;
        ctx.shadowBlur = 14;
        ctx.fillStyle = `rgba(${p.rgb}, ${alpha})`;
        ctx.fillText(p.char, 0, 0);
        ctx.restore();
      }
      requestAnimationFrame(tickDigits);
    })();

    const onDigitMove = (e) => {
      if (e.pointerType === 'touch') return;
      const t = performance.now();
      const dx = e.clientX - lastDigitX;
      const dy = e.clientY - lastDigitY;
      if (t - lastDigitAt < 55 && dx * dx + dy * dy < 144) return;
      lastDigitAt = t;
      lastDigitX = e.clientX;
      lastDigitY = e.clientY;
      if (Math.random() < 0.35) return;
      digitRain.spawn(e.clientX, e.clientY, 1 + (Math.random() < 0.35 ? 1 : 0));
    };
    document.addEventListener('pointermove', onDigitMove, { passive: true, capture: true });
    document.addEventListener('mousemove', onDigitMove, { passive: true, capture: true });
  }

  /* ---------------- Cursor, magnetic, spotlight ---------------- */
  if (finePointer && !reduced) {
    const cursor = $('.cursor');
    const dot = $('.cursor__dot');
    const ring = $('.cursor__ring');
    let mx = -100, my = -100, rx = -100, ry = -100;

    window.addEventListener('pointermove', (e) => {
      mx = e.clientX;
      my = e.clientY;
      dot.style.transform = `translate(${mx}px, ${my}px)`;
    });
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

  /* ---------------- Without GSAP / reduced motion: show everything ---------------- */
  const loader = $('#loader');
  if (!motion) {
    loader && loader.remove();
    return;
  }

  /* ================= GSAP animations ================= */
  const hasSplit = typeof window.SplitText !== 'undefined';
  const hasScramble = typeof window.ScrambleTextPlugin !== 'undefined';
  const hasDraw = typeof window.DrawSVGPlugin !== 'undefined';
  const hasCustomEase = typeof window.CustomEase !== 'undefined';
  gsap.registerPlugin(
    ScrollTrigger,
    ...[window.SplitText, window.ScrambleTextPlugin, window.DrawSVGPlugin, window.CustomEase].filter(Boolean)
  );
  if (hasCustomEase) CustomEase.create('hub', '0.16, 1, 0.3, 1');
  const EASE_OUT = hasCustomEase ? 'hub' : 'expo.out';
  const SCRAMBLE_CHARS = '01<>/{}#_';
  if (lenis) lenis.stop();

  /** Tracks SplitText instances so they can be reverted before i18n rewrites the text. */
  const splits = [];
  const revealedHeadings = new WeakSet();

  /**
   * Gives every char of a split gradient word its own slice of the parent gradient,
   * because background-clip:text breaks once chars become transformed inline-blocks.
   */
  function paintGradientChars(el, chars) {
    el.classList.add('is-split');
    const base = el.getBoundingClientRect();
    el.style.setProperty('--grad-w', `${base.width}px`);
    chars.forEach((char) => {
      char.style.setProperty('--grad-x', `${base.left - char.getBoundingClientRect().left}px`);
    });
  }

  /** Splits the hero title into chars and returns them (empty when SplitText is unavailable). */
  function splitHeroTitle() {
    if (!hasSplit) return [];
    const chars = [];
    $$('.hero__title [data-split]').forEach((el) => {
      const split = SplitText.create(el, { type: 'chars', charsClass: 'char' });
      splits.push(split);
      if (el.classList.contains('grad-text')) paintGradientChars(el, split.chars);
      chars.push(...split.chars);
    });
    return chars;
  }

  /** Masked line-by-line reveal for section headings; re-splits itself on resize. */
  function splitHeadings() {
    $$('[data-reveal]').forEach((el) => {
      if (!hasSplit) {
        gsap.from(el, {
          y: 80, autoAlpha: 0, clipPath: 'inset(0 0 100% 0)', duration: 1.3, ease: EASE_OUT,
          scrollTrigger: { trigger: el, start: 'top 85%' },
        });
        return;
      }
      el.setAttribute('aria-label', el.innerText.replace(/\s+/g, ' ').trim());
      const split = SplitText.create(el, {
        type: 'lines',
        mask: 'lines',
        aria: 'none',
        linesClass: 'hline',
        autoSplit: true,
        onSplit: (self) => {
          if (revealedHeadings.has(el)) return undefined;
          return gsap.from(self.lines, {
            yPercent: 115, rotate: 2.5, transformOrigin: '0% 0%',
            duration: 1.25, ease: EASE_OUT, stagger: 0.1,
            onComplete: () => revealedHeadings.add(el),
            scrollTrigger: { trigger: el, start: 'top 85%', once: true },
          });
        },
      });
      splits.push(split);
    });
  }

  /** Decodes mono labels from binary noise into the current-language text. */
  function scramble(el, duration = 1.3) {
    if (!hasScramble || !el) return;
    gsap.to(el, {
      duration, ease: 'none',
      scrambleText: { text: el.textContent, chars: SCRAMBLE_CHARS, speed: 0.5, revealDelay: 0.2 },
    });
  }

  // Split manifest into words
  function splitManifest() {
    $$('[data-words]').forEach((el) => {
      el.innerHTML = el.textContent.trim().split(/\s+/).map((word) => `<span class="w">${word}</span>`).join(' ');
    });
  }
  splitManifest();
  const heroChars = splitHeroTitle();
  window.__beforeLangPaint = () => {
    gsap.killTweensOf('.tag, .tag span, .nav__links a');
    splits.splice(0).forEach((split) => split.revert());
  };
  window.__resplitWords = () => {
    splitManifest();
    const previous = ScrollTrigger.getById('manifest-words');
    if (previous) previous.kill();
    gsap.to('.manifest__text .w', {
      opacity: 1, stagger: 0.1, ease: 'none',
      scrollTrigger: { id: 'manifest-words', trigger: '.manifest', start: 'top 70%', end: 'bottom 60%', scrub: true },
    });
    const chars = splitHeroTitle();
    gsap.from(chars, { yPercent: 115, rotate: 10, transformOrigin: '0% 100%', duration: 0.9, ease: EASE_OUT, stagger: 0.025 });
    splitHeadings();
    ScrollTrigger.refresh();
  };

  // Initial hidden states (set before the loader leaves)
  if (heroChars.length) gsap.set(heroChars, { yPercent: 115, rotate: 12, transformOrigin: '0% 100%' });
  else gsap.set('.hero__title .line > span', { yPercent: 115 });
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
    .to(heroChars.length ? heroChars : '.hero__title .line > span', {
      yPercent: 0, rotate: 0, duration: 1.3, ease: EASE_OUT, stagger: heroChars.length ? 0.035 : 0.09,
    }, '-=.45')
    .to('.hero__tag', { autoAlpha: 1, y: 0, duration: 0.9, ease: 'expo.out' }, '<.1')
    .add(() => scramble($('[data-i18n="hero.tag"]'), 1.4), '<')
    .to('.hero [data-fade]', { autoAlpha: 1, y: 0, duration: 1, ease: 'expo.out', stagger: 0.1 }, '<.25')
    .to('.hero .marquee', { yPercent: 0, duration: 1, ease: 'expo.out' }, '<.2')
    .from('.nav', { autoAlpha: 0, duration: 1, ease: 'power2.out' }, '<')
    .add(() => {
      loader.remove();
      lenis && lenis.start();
      ScrollTrigger.refresh();
      window.__showDeckNav && window.__showDeckNav();
    });

  gsap.to(counter, {
    v: 100, duration: 1.4, ease: 'power2.inOut',
    onUpdate: () => {
      const v = Math.round(counter.v);
      count.textContent = String(v).padStart(2, '0');
      bar.style.width = v + '%';
    },
    onComplete: () => fontsReady.then(() => {
      repaintGradientChars();
      intro.play();
    }),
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
  splitHeadings();
  $$('[data-fade]').forEach((el) => {
    if (el.closest('.hero')) return;
    gsap.to(el, { autoAlpha: 1, y: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
  });

  /* ---- Labels decode ---- */
  $$('.tag').forEach((el) => {
    if (el.classList.contains('hero__tag')) return;
    ScrollTrigger.create({ trigger: el, start: 'top 92%', once: true, onEnter: () => scramble(el) });
  });

  /* ---- Cards ---- */
  gsap.set('[data-card]', { autoAlpha: 0, y: 80, scale: 0.96 });
  ScrollTrigger.batch('[data-card]', {
    start: 'top 90%',
    onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, y: 0, scale: 1, duration: 1.2, ease: EASE_OUT, stagger: 0.1, overwrite: 'auto' }),
  });

  setupIconDrawing();
  setupJoinChips();
  setupScrollVelocity();
  if (finePointer) {
    setupCardTilt();
    setupHeroCharHover();
    setupNavScramble();
  }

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

  /** Line icons draw themselves when they scroll in and redraw when their card is hovered. */
  function setupIconDrawing() {
    if (!hasDraw) return;
    const STROKE_SHAPES = 'path, circle, line, polyline, rect';
    $$('.icon-badge svg, .goal__art, .join__chip-icon').forEach((svg) => {
      const shapes = $$(STROKE_SHAPES, svg).filter((shape) => getComputedStyle(shape).stroke !== 'none');
      if (!shapes.length) return;
      gsap.set(shapes, { drawSVG: '0%' });
      ScrollTrigger.create({
        trigger: svg, start: 'top 90%', once: true,
        onEnter: () => gsap.to(shapes, { drawSVG: '100%', duration: 1.6, delay: 0.3, ease: 'power2.inOut', stagger: 0.12 }),
      });
      const card = svg.closest('[data-card]');
      if (!card || !finePointer || !svg.closest('.icon-badge')) return;
      card.addEventListener('pointerenter', () => {
        if (gsap.isTweening(shapes[0])) return;
        gsap.fromTo(shapes, { drawSVG: '50% 50%' }, { drawSVG: '0% 100%', duration: 0.9, ease: 'power3.out', stagger: 0.06 });
      });
    });
  }

  function setupJoinChips() {
    if (!$('.join__chip')) return;
    gsap.from('.join__chip', {
      autoAlpha: 0, y: 24, scale: 0.8, duration: 0.9, ease: 'back.out(2)', stagger: 0.08,
      scrollTrigger: { trigger: '.join__chips', start: 'top 92%' },
    });
  }

  /**
   * Media skews with Lenis scroll velocity and the hero marquee speeds up / reverses with it.
   * Event cards live in the horizontal track, so they lean on X instead of Y.
   */
  function setupScrollVelocity() {
    if (!lenis) return;
    const MAX_SKEW = 4;
    const SKEW_PER_VELOCITY = 0.18;
    const MARQUEE_BOOST = 0.12;
    const MARQUEE_MAX_BOOST = 4;
    const MARQUEE_DIRECTION_THRESHOLD = 0.5;
    const MARQUEE_RATE_EPSILON = 0.02;
    const QUICK = { duration: 0.6, ease: 'power3.out' };
    const skewY = $$('.bento__photo, #careerMedia');
    const skewX = $$('.event');
    const toSkewY = skewY.length ? gsap.quickTo(skewY, 'skewY', QUICK) : null;
    const toSkewX = skewX.length ? gsap.quickTo(skewX, 'skewX', QUICK) : null;
    const marqueeTrack = $('.marquee__track');
    const marquee = marqueeTrack && marqueeTrack.getAnimations ? marqueeTrack.getAnimations()[0] : null;
    let direction = 1;
    let lastRate = 1;

    gsap.ticker.add(() => {
      const velocity = lenis.velocity || 0;
      const skew = gsap.utils.clamp(-MAX_SKEW, MAX_SKEW, velocity * SKEW_PER_VELOCITY);
      if (toSkewY) toSkewY(skew);
      if (toSkewX) toSkewX(-skew);
      if (!marquee) return;
      if (Math.abs(velocity) > MARQUEE_DIRECTION_THRESHOLD) direction = velocity > 0 ? 1 : -1;
      const rate = direction * (1 + Math.min(Math.abs(velocity) * MARQUEE_BOOST, MARQUEE_MAX_BOOST));
      if (Math.abs(rate - lastRate) < MARQUEE_RATE_EPSILON) return;
      marquee.playbackRate = rate;
      lastRate = rate;
    });
  }

  /** Glass cards tilt in 3D toward the pointer. */
  function setupCardTilt() {
    const MAX_TILT = 7;
    const PERSPECTIVE = 1100;
    const QUICK = { duration: 0.7, ease: 'power3.out' };
    $$('.glass.spot').forEach((card) => {
      gsap.set(card, { transformPerspective: PERSPECTIVE });
      const toRotateX = gsap.quickTo(card, 'rotationX', QUICK);
      const toRotateY = gsap.quickTo(card, 'rotationY', QUICK);
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        toRotateY(px * MAX_TILT * 2);
        toRotateX(-py * MAX_TILT * 2);
      });
      card.addEventListener('pointerleave', () => {
        toRotateX(0);
        toRotateY(0);
      });
    });
  }

  /** Hero letters hop when the pointer passes over them; delegated so it survives re-splits. */
  function setupHeroCharHover() {
    const title = $('.hero__title');
    if (!title || !hasSplit) return;
    title.addEventListener('pointerover', (e) => {
      const char = e.target.closest('.char');
      if (!char || gsap.isTweening(char)) return;
      gsap.to(char, { yPercent: -22, rotate: -6, duration: 0.22, ease: 'power2.out', yoyo: true, repeat: 1 });
    });
    window.addEventListener('resize', repaintGradientChars);
  }

  function repaintGradientChars() {
    $$('.hero__title .grad-text.is-split').forEach((el) => paintGradientChars(el, $$('.char', el)));
  }

  function setupNavScramble() {
    if (!hasScramble) return;
    $$('.nav__links a').forEach((link) => {
      link.addEventListener('pointerenter', () => {
        if (gsap.isTweening(link)) return;
        gsap.to(link, { duration: 0.6, scrambleText: { text: link.textContent, chars: SCRAMBLE_CHARS, speed: 1 } });
      });
    });
  }
})();
