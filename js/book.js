/* Baby Book
 * Scene: a fixed 1600 x 1000 world scaled to the window.
 * Book: a 3D pivot that lies on the table plane, rises to face you,
 * then opens. Page turning follows the Farah11 book: each leaf is a
 * two-faced element that rotates -180deg around its left edge, with
 * z-index juggling and a face swap at the halfway point.
 */
(function () {
  'use strict';

  var PHOTOS = [1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 17, 19, 20, 22, 23, 24, 25, 26, 27]
    .map(function (n) { return 'images/baby-safety-manual-' + n + '.jpg'; });

  var P = 420, H = 560, T = 34;        // page width, height, thickness (match CSS)
  var TILT = 72;                        // table plane tilt, degrees
  var TABLE_C = { x: 800, y: 780 };     // table plane centre in world px
  var PIVOT_C = { x: 800, y: 470 };     // pivot box centre in world px
  var LIE = { u: 0, v: 40, s: 0.62 };   // where the book rests on the table
  var FLIP_MS = 950;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var body = document.body, world = $('#world'), pivot = $('#pivot'), book = $('#book');
  var prevBtn = $('#prev'), nextBtn = $('#next'), closeBtn = $('#close'), count = $('#count');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- build pages ---------------- */
  var GOLD_DEFS = '<defs><linearGradient id="g{id}" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="#7a5412"/><stop offset=".35" stop-color="#f6e27a"/>' +
    '<stop offset=".55" stop-color="#c99a2e"/><stop offset=".8" stop-color="#fff7d6"/>' +
    '<stop offset="1" stop-color="#9c7020"/></linearGradient></defs>';

  function corner(i) {
    return '<div class="corner c' + i + '"><svg viewBox="0 0 46 46">' + GOLD_DEFS.replace('{id}', 'c' + i) +
      '<path d="M2 44 V10 Q2 2 10 2 H44 M8 44 V14 Q8 8 14 8 H44 M14 22 q8 -8 16 0 q-8 8 -16 0z" ' +
      'fill="none" stroke="url(#gc' + i + ')" stroke-width="2"/><circle cx="22" cy="22" r="2.5" fill="url(#gc' + i + ')"/></svg></div>';
  }

  function coverHTML() {
    var emblem = '<svg class="emblem" viewBox="0 0 100 100">' + GOLD_DEFS.replace('{id}', 'em') +
      '<g fill="none" stroke="url(#gem)" stroke-width="3" stroke-linecap="round">' +
      '<circle cx="50" cy="50" r="44" stroke-width="2"/><circle cx="50" cy="50" r="38" stroke-width="1"/></g>' +
      '<path d="M50 72 C30 58 24 46 30 37 C36 28 46 30 50 39 C54 30 64 28 70 37 C76 46 70 58 50 72Z" fill="url(#gem)"/>' +
      '<g fill="url(#gem)"><path d="M22 24 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z"/><path d="M78 22 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5z"/>' +
      '<path d="M76 74 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5z"/></g></svg>';
    var sparkles = [[30, 36], [74, 30], [62, 60], [22, 62], [80, 70]].map(function (p, i) {
      return '<i class="sparkle" style="left:' + p[0] + '%;top:' + p[1] + '%;animation-delay:' + (i * 0.55).toFixed(2) + 's"></i>';
    }).join('');
    return '<div class="hinge"></div><div class="foilframe"></div>' + corner(1) + corner(2) + corner(3) + corner(4) +
      emblem + '<h1 class="gold">Baby Book</h1><p class="sub gold">Our Little Treasure</p>' + sparkles + '<div class="sheen"></div>';
  }

  var DOODLES = ['&#9825;', '&#9734;', '&#10047;', '&#9790;'];
  function face(f, side) {
    var cls = 'face ' + side, inner = '';
    if (f.type === 'cover') { cls += ' cover'; inner = coverHTML(); }
    else if (f.type === 'inside') {
      cls += ' page inside';
      inner = '<div class="bookplate"><small>This book belongs to</small><strong>our little one</strong>' +
        '<span>every page a first, every first a memory</span></div>';
    } else if (f.type === 'photo') {
      var r = (((f.n * 37) % 7) - 3) * 0.45;
      cls += ' page paper';
      inner = '<div class="mount" style="--r:' + r.toFixed(2) + 'deg"><img src="' + f.src + '" alt="Baby book photo ' + f.n +
        '" decoding="async" draggable="false"><i class="pc a"></i><i class="pc b"></i><i class="pc c"></i><i class="pc d"></i></div>' +
        '<span class="doodle">' + DOODLES[f.n % DOODLES.length] + '</span><span class="pno">' + f.n + '</span>';
    } else if (f.type === 'end') {
      cls += ' page paper endpage';
      inner = '<h2>The End</h2><p>and the beginning of everything</p>';
    }
    return '<div class="' + cls + '">' + inner + '</div>';
  }

  var faces = [{ type: 'cover' }, { type: 'inside' }]
    .concat(PHOTOS.map(function (src, i) { return { type: 'photo', src: src, n: i + 1 }; }))
    .concat([{ type: 'end' }]);
  if (faces.length % 2) faces.push({ type: 'blank' });

  var leaves = [];
  for (var i = 0; i < faces.length; i += 2) {
    var leaf = document.createElement('div');
    leaf.className = 'leaf';
    leaf.innerHTML = face(faces[i], 'front') + face(faces[i + 1], 'back');
    book.appendChild(leaf);
    leaves.push(leaf);
  }
  var N = leaves.length;     // cur ranges 0..N (number of leaves turned)
  var cur = 0, busy = false, mode = 'table';

  /* ---------------- layout ---------------- */
  var s = 1, fit = 1;
  function layout() {
    var vw = window.innerWidth, vh = window.innerHeight;
    s = Math.max(vw / 1600, vh / 1000);
    world.style.setProperty('--s', s.toFixed(4));
    var k = 1.05;
    fit = Math.min((vw * 0.94) / (2 * P * s * k), (vh - 130) / (H * s * k), 1.3);
    if (mode === 'open') setPose(poseOpen(), 0);
    else if (mode === 'table') setPose(poseLying(0), 0);
  }

  function rad(d) { return d * Math.PI / 180; }
  function poseLying(lift) {
    var th = rad(TILT), up = T * LIE.s + 1 + (lift || 0);
    return {
      x: LIE.u,
      y: TABLE_C.y + LIE.v * Math.cos(th) - up * Math.sin(th) - PIVOT_C.y,
      z: LIE.v * Math.sin(th) + up * Math.cos(th),
      rx: TILT - (lift ? 8 : 0), sc: LIE.s, shift: 0
    };
  }
  function poseOpen() {
    return { x: 0, y: -14, z: 60, rx: 4, sc: fit, shift: cur > 0 ? P / 2 : 0 };
  }
  function setPose(p, ms, ease) {
    pivot.style.transition = ms ? 'transform ' + ms + 'ms ' + (ease || 'cubic-bezier(.645,.045,.355,1)') : 'none';
    var st = pivot.style;
    st.setProperty('--px', p.x.toFixed(2) + 'px');
    st.setProperty('--py', p.y.toFixed(2) + 'px');
    st.setProperty('--pz', p.z.toFixed(2) + 'px');
    st.setProperty('--prx', p.rx.toFixed(2) + 'deg');
    st.setProperty('--ps', p.sc.toFixed(4));
    st.setProperty('--shift', p.shift + 'px');
  }

  /* ---------------- leaf flipping (Farah11) ---------------- */
  function zFor(i, c) { return i < c ? i + 1 : N - i + 1; }
  function render(first) {
    leaves.forEach(function (l, i) {
      l.classList.toggle('flipped', i < cur);
      if (first) { l.classList.toggle('showback', i < cur); l.style.zIndex = zFor(i, cur); }
    });
    prevBtn.disabled = cur === 0;
    nextBtn.disabled = cur === N;
    if (cur === 0) count.textContent = 'Cover';
    else if (cur === N) count.textContent = 'The End';
    else {
      var a = faces[2 * cur - 1], b = faces[2 * cur], nums = [];
      if (a.type === 'photo') nums.push(a.n);
      if (b && b.type === 'photo') nums.push(b.n);
      count.textContent = nums.length ? 'Page ' + nums.join(' & ') + ' of ' + PHOTOS.length : (cur === 1 ? 'Page 1 of ' + PHOTOS.length : 'The End');
    }
    if (mode === 'open') setPose(poseOpen(), FLIP_MS);
  }

  function go(dir, fast) {
    if (busy || mode !== 'open') return false;
    var to = cur + dir;
    if (to < 0 || to > N) return false;
    busy = true;
    var ms = fast ? 420 : FLIP_MS;
    var turning = dir > 0 ? leaves[cur] : leaves[to];
    turning.style.transitionDuration = ms + 'ms';
    turning.style.zIndex = 200;
    turning.classList.add('turning');
    setTimeout(function () { turning.classList.toggle('showback', dir > 0); }, ms / 2);
    setTimeout(function () {
      leaves.forEach(function (l, i) { l.style.zIndex = zFor(i, to); });
      turning.classList.remove('turning');
      turning.style.transitionDuration = '';
      busy = false;
    }, ms + 30);
    cur = to;
    render();
    return true;
  }

  /* ---------------- rise / lower ---------------- */
  var timers = [];
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }

  function rise() {
    if (mode !== 'table') return;
    mode = 'moving';
    body.classList.remove('on-table');
    body.classList.add('risen');
    var liftMs = reduce ? 1 : 700, presentMs = reduce ? 1 : 1900;
    setPose(poseLying(110), liftMs, 'cubic-bezier(.2,.7,.3,1)');
    later(function () {
      setPose({ x: 0, y: -14, z: 60, rx: 4, sc: fit, shift: 0 }, presentMs, 'cubic-bezier(.55,0,.2,1)');
    }, liftMs + 60);
    later(function () {
      mode = 'open';
      body.classList.add('reading');
      go(1);
    }, liftMs + presentMs + 250);
  }

  function lower() {
    if (mode !== 'open' || busy) return;
    mode = 'closing';
    body.classList.remove('reading');
    (function back() {
      if (cur === 0) {
        later(function () {
          mode = 'moving';
          setPose(poseLying(110), reduce ? 1 : 1500, 'cubic-bezier(.55,0,.2,1)');
          later(function () {
            setPose(poseLying(0), reduce ? 1 : 600, 'cubic-bezier(.4,0,.6,1)');
            body.classList.remove('risen');
          }, reduce ? 10 : 1550);
          later(function () { mode = 'table'; body.classList.add('on-table'); }, reduce ? 20 : 2200);
        }, 350);
        return;
      }
      mode = 'open'; go(-1, true); mode = 'closing';
      later(back, 470);
    })();
  }

  /* ---------------- input ---------------- */
  pivot.addEventListener('click', function (e) {
    if (mode === 'table') { rise(); return; }
    if (mode !== 'open') return;
    if (cur === 0) { go(1); return; }
    var hinge = book.getBoundingClientRect().left;
    go(e.clientX > hinge ? 1 : -1);
  });
  nextBtn.addEventListener('click', function (e) { e.stopPropagation(); go(1); });
  prevBtn.addEventListener('click', function (e) { e.stopPropagation(); go(-1); });
  closeBtn.addEventListener('click', function (e) { e.stopPropagation(); lower(); });
  document.addEventListener('keydown', function (e) {
    if (mode === 'table' && (e.key === 'Enter' || e.key === ' ')) { rise(); e.preventDefault(); return; }
    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') { go(1); e.preventDefault(); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { go(-1); e.preventDefault(); }
    else if (e.key === 'Escape') lower();
  });
  var tx = null, ty = null;
  document.addEventListener('touchstart', function (e) { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (tx === null) return;
    var dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    tx = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) { go(dx < 0 ? 1 : -1); e.preventDefault(); }
  }, { passive: false });
  window.addEventListener('resize', layout);

  /* ---------------- start ---------------- */
  // ?still keeps the book on the table (useful for screenshots); #open jumps straight to reading.
  layout();
  render(true);
  body.classList.add('on-table');
  var q = location.search + location.hash;
  function start() {
    if (/still/.test(q)) return;
    later(rise, /open/.test(q) ? 0 : 1400);
  }
  if (document.fonts && document.fonts.ready) {
    var done = false, kick = function () { if (!done) { done = true; start(); } };
    document.fonts.ready.then(kick); setTimeout(kick, 2500);
  } else start();
})();
