(function () {
  'use strict';

  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $  = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* $75 consultation Payment Link, created in the Stripe Dashboard.
     Kept in sync with the same constant in start.html. */
  var CONSULT_LINK = 'https://buy.stripe.com/3cI8wP3wv0BGgtcdii1Jm03';
  $$('#consult-link-1, #consult-link-2').forEach(function (a) { a.href = CONSULT_LINK; });

  /* ============================================================
     NAV — stuck state, mobile overlay, active section
     ============================================================ */
  var nav = $('#nav');
  var onScroll = function () {
    nav.classList.toggle('is-stuck', window.scrollY > 60);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  var burger = $('#hamburger');
  var menu   = $('#mobile-menu');

  function setMenu(open) {
    document.body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (open) { menu.removeAttribute('hidden'); }
    else { window.setTimeout(function () { if (!document.body.classList.contains('menu-open')) menu.setAttribute('hidden', ''); }, 220); }
  }
  burger.addEventListener('click', function () {
    setMenu(!document.body.classList.contains('menu-open'));
  });
  $$('#mobile-menu a').forEach(function (a) {
    a.addEventListener('click', function () { setMenu(false); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && document.body.classList.contains('menu-open')) {
      setMenu(false);
      burger.focus();
    }
  });

  // Highlight the nav link for whichever section is on screen.
  var navLinks = $$('.nav__link');
  var watched  = navLinks
    .map(function (l) { return document.getElementById(l.getAttribute('href').slice(1)); })
    .filter(Boolean);

  if ('IntersectionObserver' in window && watched.length) {
    var visible = {};
    var navObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { visible[en.target.id] = en.isIntersecting; });
      var current = null;
      for (var i = 0; i < watched.length; i++) {
        if (visible[watched[i].id]) { current = watched[i].id; break; }
      }
      navLinks.forEach(function (l) {
        l.classList.toggle('is-active', l.getAttribute('href') === '#' + current);
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    watched.forEach(function (s) { navObs.observe(s); });
  }

  /* ============================================================
     SCROLL REVEALS
     ============================================================ */
  var reveals = $$('.reveal');
  function revealAll() { reveals.forEach(function (el) { el.classList.add('is-in'); }); }

  if (REDUCED || !('IntersectionObserver' in window)) {
    revealAll();
  } else {
    var revObs = new IntersectionObserver(function (entries, obs) {
      var n = 0;
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        window.setTimeout(function () { el.classList.add('is-in'); }, n * 80);
        n++;
        obs.unobserve(el);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    reveals.forEach(function (el) { revObs.observe(el); });

    // Failsafe: content must never be stuck at opacity 0. If the observer
    // hasn't reported a single element by now — bfcache restore, throttled
    // background tab, an engine that delivers entries late — show everything
    // rather than serve what looks like a blank page.
    window.setTimeout(function () {
      if (!document.querySelector('.reveal.is-in')) revealAll();
    }, 1600);
  }

  /* ============================================================
     FAQ ACCORDION — one open at a time
     ============================================================ */
  var questions = $$('.faq__q');
  function closeAll(except) {
    questions.forEach(function (q) {
      if (q === except) return;
      q.setAttribute('aria-expanded', 'false');
      q.nextElementSibling.style.maxHeight = '0px';
    });
  }
  questions.forEach(function (q) {
    var panel = q.nextElementSibling;
    q.addEventListener('click', function () {
      var open = q.getAttribute('aria-expanded') === 'true';
      closeAll(q);
      q.setAttribute('aria-expanded', String(!open));
      panel.style.maxHeight = open ? '0px' : panel.scrollHeight + 'px';
    });
  });
  // Keep an open panel correctly sized if the viewport reflows.
  window.addEventListener('resize', function () {
    questions.forEach(function (q) {
      if (q.getAttribute('aria-expanded') === 'true') {
        q.nextElementSibling.style.maxHeight = q.nextElementSibling.scrollHeight + 'px';
      }
    });
  });

  /* ============================================================
     THREE.JS — loaded on demand, never render-blocking
     ============================================================ */
  var threePromise = null;
  function loadThree() {
    if (threePromise) return threePromise;
    threePromise = new Promise(function (resolve, reject) {
      if (window.THREE) return resolve(window.THREE);
      var s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
      s.integrity = 'sha384-CI3ELBVUz9XQO+97x6nwMDPosPR5XvsxW2ua7N1Xeygeh1IxtgqtCkGfQY9WWdHu';
      s.crossOrigin = 'anonymous';
      s.async = true;
      s.onload  = function () { window.THREE ? resolve(window.THREE) : reject(new Error('THREE missing')); };
      s.onerror = function () { reject(new Error('three.js failed to load')); };
      document.head.appendChild(s);
    });
    return threePromise;
  }

  function hasWebGL() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext &&
        (c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (err) { return false; }
  }

  var WEBGL = hasWebGL();
  var DPR   = Math.min(window.devicePixelRatio || 1, 2);

  /* ---------- Hero: drifting wireframe floor ---------- */
  function initHero() {
    var canvas = $('#hero-canvas');
    if (!canvas || REDUCED || !WEBGL) { if (canvas) canvas.style.display = 'none'; return; }

    loadThree().then(function (THREE) {
      var host = canvas.parentElement;
      var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
      renderer.setPixelRatio(DPR);
      renderer.setClearColor(0x000000, 0);

      var scene  = new THREE.Scene();
      var camera = new THREE.PerspectiveCamera(58, 1, 0.1, 300);
      camera.position.set(0, 2.6, 9);
      camera.lookAt(0, 0, -22);

      // Two identical grids leapfrogging each other = seamless infinite drift.
      var CELL = 4, SPAN = 120;
      var geo  = new THREE.PlaneGeometry(SPAN, SPAN, SPAN / CELL, SPAN / CELL);
      var mat  = new THREE.LineBasicMaterial({ color: 0x3B82F6, transparent: true, opacity: 0.45 });
      var tiles = [];
      for (var i = 0; i < 2; i++) {
        var t = new THREE.LineSegments(new THREE.WireframeGeometry(geo), mat);
        t.rotation.x = -Math.PI / 2;
        t.position.z = -SPAN * i;
        scene.add(t);
        tiles.push(t);
      }

      function size() {
        var w = host.clientWidth, h = host.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      size();
      window.addEventListener('resize', size, { passive: true });

      var raf = null, running = false;
      function frame() {
        tiles.forEach(function (t) {
          t.position.z += 0.045;
          if (t.position.z > SPAN / 2) t.position.z -= SPAN * 2;
        });
        renderer.render(scene, camera);
        raf = requestAnimationFrame(frame);
      }
      function start() { if (!running) { running = true; frame(); } }
      function stop()  { running = false; if (raf) cancelAnimationFrame(raf); raf = null; }

      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
          entries[0].isIntersecting ? start() : stop();
        }, { threshold: 0 }).observe(host);
      } else {
        start();
      }
      document.addEventListener('visibilitychange', function () {
        document.hidden ? stop() : start();
      });
    }).catch(function () {
      canvas.style.display = 'none';
    });
  }

  /* ---------- Template cards: stacked-plane page mockups ---------- */

  // Each plane = one page region. h drives its height, tint its fill.
  // Light tints, not dark — these render on a light stage now, so every
  // fill is a pale tint rather than a near-black block. edge falls back to
  // ACCENT when unset (see below); the "hero" plane in most recipes gets an
  // explicit blue edge as a highlight, per the brief's "cool accent for 3D
  // highlights."
  var RECIPES = {
    'one-pager': {
      planes: [
        { h: 0.22, w: 2.5, tint: 0xF0F0F2 },
        { h: 1.05, w: 2.5, tint: 0xFBEDD8, edge: 0x3B82F6 },
        { h: 0.34, w: 2.5, tint: 0xF0F0F2 }
      ]
    },
    'local': {
      planes: [
        { h: 0.20, w: 2.6, tint: 0xEFF3F8 },
        { h: 0.92, w: 2.6, tint: 0xFCEEDD, edge: 0x3B82F6 },
        { h: 0.58, w: 2.6, tint: 0xEFF3F8, grid: 3 },
        { h: 0.26, w: 2.6, tint: 0xEAEAEE }
      ]
    },
    'portfolio': {
      planes: [
        { h: 0.18, w: 2.3, tint: 0xF1F1F2 },
        { h: 1.20, w: 2.7, tint: 0xE8E8EA, edge: 0x27272A },
        { h: 0.52, w: 2.7, tint: 0xF1F1F2, grid: 3 },
        { h: 0.22, w: 2.3, tint: 0xEAEAEC }
      ]
    },
    'engine': {
      planes: [
        { h: 0.20, w: 2.6, tint: 0xFBEEE0 },
        { h: 0.80, w: 2.6, tint: 0xFCE6C8, edge: 0x3B82F6 },
        { h: 0.50, w: 2.6, tint: 0xF7E4CE, grid: 4 },
        { h: 0.46, w: 2.6, tint: 0xF3DCC0, grid: 2 },
        { h: 0.24, w: 2.6, tint: 0xEFE0CC }
      ],
      orbit: true
    },
    'booking': {
      planes: [
        { h: 0.20, w: 2.6, tint: 0xFBEEE0 },
        { h: 0.66, w: 2.6, tint: 0xFCE6C8, edge: 0x3B82F6 },
        { h: 0.74, w: 2.6, tint: 0xF7E4CE, grid: 5 },
        { h: 0.40, w: 2.6, tint: 0xF3DCC0, grid: 2 },
        { h: 0.24, w: 2.6, tint: 0xEFE0CC }
      ],
      orbit: true
    },
    'storefront': {
      planes: [
        { h: 0.20, w: 2.6, tint: 0xFBEEE0 },
        { h: 0.58, w: 2.6, tint: 0xFCE6C8, edge: 0x3B82F6 },
        { h: 0.62, w: 2.6, tint: 0xF7E4CE, grid: 3 },
        { h: 0.62, w: 2.6, tint: 0xF7E4CE, grid: 3 },
        { h: 0.24, w: 2.6, tint: 0xEFE0CC }
      ],
      orbit: true
    },
    'regional': {
      planes: [
        { h: 0.20, w: 2.6, tint: 0xFBEEE0 },
        { h: 0.64, w: 2.6, tint: 0xFCE6C8, edge: 0x3B82F6 },
        { h: 0.44, w: 2.6, tint: 0xF7E4CE, grid: 5 },
        { h: 0.44, w: 2.6, tint: 0xF3DCC0, grid: 3 },
        { h: 0.24, w: 2.6, tint: 0xEFE0CC }
      ],
      orbit: true
    }
  };

  var ACCENT = 0x4F46E5;
  var AUTO_SPIN = 0.003;

  function buildCard(THREE, stage, recipe) {
    var canvas = document.createElement('canvas');
    stage.insertBefore(canvas, stage.firstChild);

    // HUD overlay — corner brackets + a small "live" readout. Pure DOM,
    // zero render cost; CSS handles the hover fade and pulse.
    var hud = document.createElement('div');
    hud.className = 'tpl__hud';
    hud.innerHTML =
      '<span class="tpl__corner tpl__corner--tl"></span>' +
      '<span class="tpl__corner tpl__corner--tr"></span>' +
      '<span class="tpl__corner tpl__corner--bl"></span>' +
      '<span class="tpl__corner tpl__corner--br"></span>' +
      '<span class="tpl__readout"><i aria-hidden="true"></i>' + (recipe.orbit ? 'LIVE.RENDER' : 'STACK.VIEW') + '</span>';
    stage.appendChild(hud);

    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(DPR);
    renderer.setClearColor(0x000000, 0);

    var scene  = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    var CAM_Y = 1.5, CAM_Z = 6.2;
    camera.position.set(0, CAM_Y, CAM_Z);
    camera.lookAt(0, 0, 0);

    var group = new THREE.Group();
    group.rotation.x = -0.34;
    scene.add(group);

    var planes = recipe.planes;
    var GAP = 0.16;
    var totalH = planes.reduce(function (a, p) { return a + p.h; }, 0) + GAP * (planes.length - 1);
    var y = totalH / 2;
    var zSpread = 0.13;
    var zStart  = -((planes.length - 1) * zSpread) / 2;
    var midIndex = (planes.length - 1) / 2;

    // Per-plane object refs, so hovering can pull the stack apart along Z
    // to reveal the layering — an "exploded view," like a CAD render.
    var planeLayers = [];

    planes.forEach(function (p, i) {
      y -= p.h / 2;
      var baseZ = zStart + i * zSpread;
      var layer = { objs: [], baseZ: baseZ, dir: i - midIndex };

      var box  = new THREE.BoxGeometry(p.w, p.h, 0.05);
      var mesh = new THREE.Mesh(box, new THREE.MeshBasicMaterial({
        color: p.tint, transparent: true, opacity: 0.92
      }));
      mesh.position.set(0, y, baseZ);

      var edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(box),
        new THREE.LineBasicMaterial({ color: p.edge || ACCENT, transparent: true, opacity: 0.85 })
      );
      edges.position.copy(mesh.position);

      group.add(mesh, edges);
      layer.objs.push(mesh, edges);

      // Content-grid planes get little cards sitting proud of the surface.
      if (p.grid) {
        var cw   = (p.w - 0.28) / p.grid - 0.08;
        var ch   = p.h * 0.52;
        var cGeo = new THREE.BoxGeometry(cw, ch, 0.03);
        for (var c = 0; c < p.grid; c++) {
          var x = -p.w / 2 + 0.14 + cw / 2 + c * (cw + 0.08);
          var cEdge = new THREE.LineSegments(
            new THREE.EdgesGeometry(cGeo),
            new THREE.LineBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.45 })
          );
          cEdge.position.set(x, y, baseZ + 0.06);
          group.add(cEdge);
          layer.objs.push(cEdge);
        }
      }

      planeLayers.push(layer);
      y -= p.h / 2 + GAP;
    });

    // Faint ground grid beneath the stack — HUD/technical-drawing feel.
    var floorY = -(totalH / 2 + 0.55);
    var floorGeo = new THREE.PlaneGeometry(4.4, 4.4, 8, 8);
    var floor = new THREE.LineSegments(
      new THREE.WireframeGeometry(floorGeo),
      new THREE.LineBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.10 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = floorY;
    group.add(floor);

    // Interactive tier: a node orbiting the stack, with its path drawn in,
    // plus a short fading comet trail for a sense of motion/energy.
    var node = null, orbitAngle = 0, trail = [], trailHistory = [];
    if (recipe.orbit) {
      node = new THREE.Mesh(
        new THREE.BoxGeometry(0.17, 0.17, 0.17),
        new THREE.MeshBasicMaterial({ color: 0x3B82F6 })
      );
      var nodeEdge = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(0.24, 0.24, 0.24)),
        new THREE.LineBasicMaterial({ color: 0x1D4ED8, transparent: true, opacity: 0.9 })
      );
      node.add(nodeEdge);
      group.add(node);

      var ringPts = [];
      for (var a = 0; a <= 64; a++) {
        var th = (a / 64) * Math.PI * 2;
        ringPts.push(new THREE.Vector3(Math.cos(th) * 1.85, 0, Math.sin(th) * 1.85));
      }
      var ringGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
      group.add(new THREE.Line(ringGeo, new THREE.LineBasicMaterial({
        color: ACCENT, transparent: true, opacity: 0.35
      })));

      var TRAIL_N = 5;
      for (var t = 0; t < TRAIL_N; t++) {
        var ghost = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, 0.1, 0.1),
          new THREE.MeshBasicMaterial({ color: 0x3B82F6, transparent: true, opacity: 0 })
        );
        group.add(ghost);
        trail.push(ghost);
      }
    }

    function size() {
      var w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    size();

    /* ---- pointer drag with inertia easing back to auto-spin ---- */
    var dragging = false, lastX = 0, vel = AUTO_SPIN;
    // Hover state drives the explode-apart and the camera parallax peek.
    var hovering = false, explode = 0, camTX = 0, camTY = CAM_Y;

    stage.addEventListener('pointerenter', function () { hovering = true; });
    stage.addEventListener('pointerdown', function (e) {
      dragging = true;
      lastX = e.clientX;
      vel = 0;
      if (stage.setPointerCapture) { try { stage.setPointerCapture(e.pointerId); } catch (err) {} }
    });
    stage.addEventListener('pointermove', function (e) {
      var rect = stage.getBoundingClientRect();
      var nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      var ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      camTX = nx * 0.55;
      camTY = CAM_Y - ny * 0.35;
      if (!dragging) return;
      var dx = e.clientX - lastX;
      lastX = e.clientX;
      group.rotation.y += dx * 0.008;
      vel = dx * 0.008;
    });
    function release() { dragging = false; }
    function leave() { dragging = false; hovering = false; camTX = 0; camTY = CAM_Y; }
    stage.addEventListener('pointerup', release);
    stage.addEventListener('pointercancel', release);
    stage.addEventListener('pointerleave', leave);

    var raf = null, running = false;
    function frame() {
      if (!dragging) {
        // Blend the throw velocity back toward the resting spin.
        vel = vel * 0.92 + AUTO_SPIN * 0.08;
        group.rotation.y += vel;
      }

      // Exploded view: ease each plane's Z toward its pulled-apart target.
      explode += ((hovering ? 1 : 0) - explode) * 0.09;
      if (explode > 0.001) {
        planeLayers.forEach(function (layer) {
          var z = layer.baseZ + layer.dir * 0.5 * explode;
          layer.objs.forEach(function (o) { o.position.z = z; });
        });
      }

      // Cursor parallax — camera drifts toward the pointer, always centered.
      camera.position.x += (camTX - camera.position.x) * 0.08;
      camera.position.y += (camTY - camera.position.y) * 0.08;
      camera.lookAt(0, 0, 0);

      if (node) {
        orbitAngle += 0.014;
        node.position.set(Math.cos(orbitAngle) * 1.85, Math.sin(orbitAngle * 1.6) * 0.5, Math.sin(orbitAngle) * 1.85);
        node.rotation.x += 0.02;
        node.rotation.y += 0.015;

        trailHistory.unshift({ x: node.position.x, y: node.position.y, z: node.position.z });
        if (trailHistory.length > trail.length * 3) trailHistory.pop();
        trail.forEach(function (ghost, i) {
          var h = trailHistory[(i + 1) * 3];
          if (!h) { ghost.material.opacity = 0; return; }
          ghost.position.set(h.x, h.y, h.z);
          ghost.material.opacity = 0.32 * (1 - i / trail.length);
          var s = 1 - i / trail.length * 0.6;
          ghost.scale.set(s, s, s);
        });
      }

      renderer.render(scene, camera);
      raf = requestAnimationFrame(frame);
    }

    return {
      start: function () { if (!running) { running = true; size(); frame(); } },
      stop:  function () { running = false; if (raf) cancelAnimationFrame(raf); raf = null; },
      size:  size,
      still: function () { size(); renderer.render(scene, camera); }
    };
  }

  function initTemplates() {
    var stages = $$('.tpl__stage');
    if (!stages.length) return;

    if (!WEBGL) {
      stages.forEach(function (s) { s.classList.add('no-webgl'); });
      return;
    }

    var cards = [];

    // Renderers are created the first time a card scrolls into view, and the
    // loop is stopped the moment it scrolls out. Never six loops at once.
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var stage = en.target;

        if (!en.isIntersecting) {
          if (stage._card) stage._card.stop();
          return;
        }

        if (stage._card) { stage._card.start(); return; }
        if (stage._loading) return;
        stage._loading = true;

        loadThree().then(function (THREE) {
          var recipe = RECIPES[stage.getAttribute('data-tpl')];
          if (!recipe) return;
          var card = buildCard(THREE, stage, recipe);
          stage._card = card;
          cards.push(card);
          if (REDUCED) card.still();   // draw one frame, then leave it alone
          else card.start();
        }).catch(function () {
          stage.classList.add('no-webgl');
        });
      });
    }, { rootMargin: '160px 0px' });

    stages.forEach(function (s) { obs.observe(s); });

    var resizeTimer = null;
    window.addEventListener('resize', function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(function () {
        cards.forEach(function (c) { c.size(); });
      }, 150);
    }, { passive: true });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) cards.forEach(function (c) { c.stop(); });
    });
  }

  // Kick the 3D off after first paint so it never competes with LCP.
  function boot() { initHero(); initTemplates(); }
  if (window.requestIdleCallback) requestIdleCallback(boot, { timeout: 1500 });
  else window.setTimeout(boot, 400);
})();
