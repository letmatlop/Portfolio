/* Visualizador de imagens das páginas de projeto
   - todas as imagens (hero, grades e imagem larga) abrem o visualizador
   - fundo escuro, setas em posição fixa na tela, carrossel de miniaturas, loop infinito
   - teclado: ← → navegam, Esc fecha */
(function () {
  'use strict';

  var css = '\
.lb-clickable{cursor:zoom-in;}\
.lb-clickable:focus-visible{outline:2px solid #ff1493;outline-offset:3px;}\
.lb{position:fixed;inset:0;z-index:1000;background:rgba(0,0,0,0.97);display:none;flex-direction:column;opacity:0;transition:opacity .25s ease;font-family:"Almarai",sans-serif;}\
.lb.open{display:flex;}\
.lb.show{opacity:1;}\
.lb-stage{position:relative;flex:1 1 auto;min-height:0;display:flex;align-items:center;justify-content:center;padding:64px 112px 16px;overflow:hidden;cursor:zoom-in;}\
.lb-stage.zoomed{cursor:grab;}\
.lb-stage.zoomed.panning{cursor:grabbing;}\
.lb-img-wrap{display:flex;align-items:center;justify-content:center;width:100%;height:100%;transform-origin:center center;will-change:transform;}\
.lb-img{max-width:100%;max-height:100%;object-fit:contain;display:block;border-radius:6px;user-select:none;-webkit-user-drag:none;transition:opacity .18s ease;pointer-events:none;}\
.lb-img.swap{opacity:0;}\
.lb-zoom-hint{position:absolute;bottom:8px;left:50%;transform:translateX(-50%);font-size:11px;letter-spacing:.06em;color:#555;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .4s;}\
.lb-zoom-hint.show{opacity:1;}\
.lb-btn{position:fixed;width:44px;height:44px;border-radius:50%;border:1.5px solid #fff;background:rgba(17,17,17,0.85);color:#fff;display:flex;align-items:center;justify-content:center;font-family:"Almarai",sans-serif;font-size:18px;line-height:1;cursor:pointer;padding:0;transition:background .2s,color .2s;z-index:2;}\
.lb-btn:hover,.lb-btn:focus-visible{background:#fff;color:#111;outline:none;}\
.lb-prev{left:32px;top:calc(50% - 48px);}\
.lb-next{right:32px;top:calc(50% - 48px);}\
.lb-close{top:20px;right:24px;width:40px;height:40px;font-size:16px;}\
.lb-count{position:absolute;top:30px;left:32px;font-size:13px;letter-spacing:.08em;color:#8a8a8a;}\
.lb-thumbs{flex:0 0 auto;display:flex;gap:8px;overflow-x:auto;padding:12px 24px 24px;scrollbar-width:thin;scrollbar-color:#444 transparent;}\
.lb-thumbs::-webkit-scrollbar{height:6px;}\
.lb-thumbs::-webkit-scrollbar-thumb{background:#444;border-radius:3px;}\
.lb-thumb{flex:0 0 auto;width:96px;height:64px;padding:0;border:1.5px solid transparent;border-radius:6px;overflow:hidden;background:#222;cursor:pointer;opacity:.5;transition:opacity .2s,border-color .2s;}\
.lb-thumb:first-child{margin-left:auto;}\
.lb-thumb:last-child{margin-right:auto;}\
.lb-thumb img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;}\
.lb-thumb:hover{opacity:.85;}\
.lb-thumb.active{opacity:1;border-color:#fff;}\
.lb-thumb:focus-visible{outline:2px solid #ff1493;outline-offset:2px;}\
body.lb-lock{overflow:hidden;}\
@media (max-width:768px){\
.lb-stage{padding:60px 12px 12px;}\
.lb-btn{width:38px;height:38px;font-size:16px;}\
.lb-prev{left:10px;}.lb-next{right:10px;}\
.lb-close{top:14px;right:14px;width:36px;height:36px;}\
.lb-count{top:24px;left:16px;}\
.lb-thumb{width:72px;height:48px;}\
.lb-thumbs{padding:10px 14px 18px;}\
}';
  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  // ── coleta as imagens da página, na ordem do documento (sem repetir a mesma imagem) ──
  var triggers = Array.prototype.slice.call(
    document.querySelectorAll('.project-hero, .grid-img, .full-img')
  ).filter(function (el) { return el.querySelector('img'); });

  var gallery = [];   // { src, alt }
  var indexBySrc = {};
  triggers.forEach(function (el) {
    var img = el.querySelector('img');
    var src = img.getAttribute('src');
    if (!(src in indexBySrc)) {
      indexBySrc[src] = gallery.length;
      gallery.push({ src: src, alt: img.getAttribute('alt') || '' });
    }
    el.dataset.lbIndex = indexBySrc[src];
  });
  if (!gallery.length) return;

  // ── monta o visualizador ──
  var root = document.createElement('div');
  root.className = 'lb';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Visualizador de imagens');
  root.innerHTML =
    '<div class="lb-count" aria-live="polite"></div>' +
    '<button type="button" class="lb-btn lb-close" aria-label="Fechar">✕</button>' +
    '<button type="button" class="lb-btn lb-prev" aria-label="Imagem anterior">←</button>' +
    '<button type="button" class="lb-btn lb-next" aria-label="Próxima imagem">→</button>' +
    '<div class="lb-stage"><div class="lb-img-wrap"><img class="lb-img" alt="" draggable="false"/></div>' +
    '<div class="lb-zoom-hint">scroll para zoom · duplo clique para resetar</div></div>' +
    '<div class="lb-thumbs" role="tablist"></div>';
  document.body.appendChild(root);

  var stage   = root.querySelector('.lb-stage');
  var imgWrap = root.querySelector('.lb-img-wrap');
  var big     = root.querySelector('.lb-img');
  var zoomHint = root.querySelector('.lb-zoom-hint');
  var count = root.querySelector('.lb-count');
  var thumbsBox = root.querySelector('.lb-thumbs');
  var thumbs = gallery.map(function (g, i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'lb-thumb';
    b.setAttribute('aria-label', 'Ver imagem ' + (i + 1) + ' de ' + gallery.length);
    var im = document.createElement('img');
    im.src = g.src; im.alt = ''; im.draggable = false;
    b.appendChild(im);
    b.addEventListener('click', function () { show(i); });
    thumbsBox.appendChild(b);
    return b;
  });

  var current = 0;
  var isOpen = false;
  var lastFocus = null;
  var swapTimer = null;

  function preload(i) {
    var n = gallery.length;
    var im = new Image();
    im.src = gallery[((i % n) + n) % n].src;
  }

  function show(i, instant) {
    var n = gallery.length;
    current = ((i % n) + n) % n; // loop: depois da última volta para a primeira e vice-versa
    var g = gallery[current];

    function apply() {
      big.src = g.src;
      big.alt = g.alt;
      big.classList.remove('swap');
    }
    clearTimeout(swapTimer);
    if (instant) { apply(); }
    else {
      big.classList.add('swap');
      swapTimer = setTimeout(apply, 120);
    }

    count.textContent = (current + 1) + ' / ' + n;
    thumbs.forEach(function (t, k) {
      var on = k === current;
      t.classList.toggle('active', on);
      t.setAttribute('aria-current', on ? 'true' : 'false');
    });
    // centraliza a miniatura ativa dentro do carrossel de miniaturas
    var t = thumbs[current];
    var target = t.offsetLeft - (thumbsBox.clientWidth - t.offsetWidth) / 2;
    if (thumbsBox.scrollTo) thumbsBox.scrollTo({ left: target, behavior: instant ? 'auto' : 'smooth' });
    else thumbsBox.scrollLeft = target;

    preload(current + 1); preload(current - 1);
  }

  function open(i) {
    lastFocus = document.activeElement;
    isOpen = true;
    root.classList.add('open');
    document.body.classList.add('lb-lock');
    zScale = 1; zX = 0; zY = 0;
    if (imgWrap) { imgWrap.style.transform = ''; imgWrap.style.transition = ''; }
    show(i, true);
    // força o reflow para a transição de opacidade funcionar
    void root.offsetWidth;
    root.classList.add('show');
    root.querySelector('.lb-close').focus({ preventScroll: true });
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    root.classList.remove('show');
    document.body.classList.remove('lb-lock');
    setTimeout(function () { if (!isOpen) root.classList.remove('open'); }, 260);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  function next() { resetZoom(); show(current + 1); }
  function prev() { resetZoom(); show(current - 1); }

  // ── ZOOM ──
  var zScale = 1;
  var zX = 0, zY = 0;         // translação em px
  var MIN_SCALE = 1, MAX_SCALE = 5;
  var hintTimer = null;

  function applyZoom() {
    imgWrap.style.transform = 'translate(' + zX + 'px,' + zY + 'px) scale(' + zScale + ')';
    var z = zScale > 1.01;
    stage.classList.toggle('zoomed', z);
  }

  function resetZoom() {
    zScale = 1; zX = 0; zY = 0;
    applyZoom();
    imgWrap.style.transition = 'transform .22s ease';
    setTimeout(function () { imgWrap.style.transition = ''; }, 240);
  }

  function showHint() {
    zoomHint.classList.add('show');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(function () { zoomHint.classList.remove('show'); }, 2200);
  }

  function clampPan() {
    if (zScale <= 1) { zX = 0; zY = 0; return; }
    var sw = stage.clientWidth, sh = stage.clientHeight;
    var iw = imgWrap.clientWidth, ih = imgWrap.clientHeight;
    var maxX = Math.max(0, (iw * zScale - sw) / 2);
    var maxY = Math.max(0, (ih * zScale - sh) / 2);
    zX = Math.max(-maxX, Math.min(maxX, zX));
    zY = Math.max(-maxY, Math.min(maxY, zY));
  }

  // scroll — zoom centrado no cursor
  stage.addEventListener('wheel', function (e) {
    if (!isOpen) return;
    e.preventDefault();
    var rect = stage.getBoundingClientRect();
    var cx = e.clientX - rect.left - rect.width  / 2;
    var cy = e.clientY - rect.top  - rect.height / 2;
    var delta = e.deltaY < 0 ? 1.12 : 0.89;
    var newScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, zScale * delta));
    var ratio = newScale / zScale;
    zX = cx + (zX - cx) * ratio;
    zY = cy + (zY - cy) * ratio;
    zScale = newScale;
    clampPan();
    applyZoom();
    if (zScale > 1.05) showHint();
  }, { passive: false });

  // duplo clique — reseta
  stage.addEventListener('dblclick', function (e) {
    if (e.target === stage || imgWrap.contains(e.target)) resetZoom();
  });

  // arrastar com mouse quando zoomed
  var panActive = false, panX0, panY0, panZX0, panZY0;
  stage.addEventListener('mousedown', function (e) {
    if (!isOpen || zScale <= 1 || e.button !== 0) return;
    panActive = true;
    panX0 = e.clientX; panY0 = e.clientY;
    panZX0 = zX; panZY0 = zY;
    stage.classList.add('panning');
    e.preventDefault();
  });
  window.addEventListener('mousemove', function (e) {
    if (!panActive) return;
    zX = panZX0 + (e.clientX - panX0);
    zY = panZY0 + (e.clientY - panY0);
    clampPan();
    applyZoom();
  });
  window.addEventListener('mouseup', function () {
    if (panActive) { panActive = false; stage.classList.remove('panning'); }
  });

  // zoom por clique simples quando não zoomed (toggle 2× e reset)
  stage.addEventListener('click', function (e) {
    if (e.target === stage) { close(); return; }
    if (!imgWrap.contains(e.target)) return;
    if (zScale < 1.05) {
      // zoom 2× centrado
      var rect = stage.getBoundingClientRect();
      var cx = e.clientX - rect.left - rect.width  / 2;
      var cy = e.clientY - rect.top  - rect.height / 2;
      zScale = 2;
      zX = cx * (1 - zScale);
      zY = cy * (1 - zScale);
      clampPan();
      imgWrap.style.transition = 'transform .22s ease';
      applyZoom();
      setTimeout(function () { imgWrap.style.transition = ''; }, 240);
      showHint();
    }
  });

  // pinch-zoom touch
  var touch0 = null, touch1 = null, pinchDist0 = 0, pinchScale0 = 1;
  var swipeX0 = null;
  stage.addEventListener('touchstart', function (e) {
    if (e.touches.length === 2) {
      touch0 = e.touches[0]; touch1 = e.touches[1];
      pinchDist0 = Math.hypot(touch1.clientX - touch0.clientX, touch1.clientY - touch0.clientY);
      pinchScale0 = zScale;
      swipeX0 = null; // cancela swipe
    } else if (e.touches.length === 1) {
      swipeX0 = e.touches[0].clientX;
    }
  }, { passive: true });
  stage.addEventListener('touchmove', function (e) {
    if (e.touches.length === 2) {
      e.preventDefault();
      var t0 = e.touches[0], t1 = e.touches[1];
      var d = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      zScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, pinchScale0 * d / pinchDist0));
      clampPan();
      applyZoom();
      if (zScale > 1.05) showHint();
    }
  }, { passive: false });

  root.querySelector('.lb-next').addEventListener('click', next);
  root.querySelector('.lb-prev').addEventListener('click', prev);
  root.querySelector('.lb-close').addEventListener('click', close);

  document.addEventListener('keydown', function (e) {
    if (!isOpen) return;
    if (e.key === 'Escape') { if (zScale > 1.01) resetZoom(); else close(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
    else if (e.key === '+' || e.key === '=') {
      zScale = Math.min(MAX_SCALE, zScale * 1.25); clampPan(); applyZoom(); if(zScale>1.05)showHint();
    } else if (e.key === '-') {
      zScale = Math.max(MIN_SCALE, zScale * 0.8); clampPan(); applyZoom();
      if (zScale <= 1.01) { zX=0;zY=0;applyZoom(); }
    } else if (e.key === '0') { resetZoom(); }
  });

  // swipe touch — só quando não zoomed
  stage.addEventListener('touchend', function (e) {
    if (zScale > 1.05) return; // quando zoomed não navega com swipe
    if (swipeX0 === null) return;
    var dx = e.changedTouches[0].clientX - swipeX0;
    swipeX0 = null;
    if (Math.abs(dx) > 50) { dx < 0 ? next() : prev(); }
  });

  // ── torna as imagens da página clicáveis ──
  triggers.forEach(function (el) {
    el.classList.add('lb-clickable');
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    el.setAttribute('aria-label', 'Ampliar imagem');
    var idx = parseInt(el.dataset.lbIndex, 10);
    el.addEventListener('click', function () { open(idx); });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(idx); }
    });
  });
})();
