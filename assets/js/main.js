(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement;

  // Hauteur d'écran mesurée une seule fois (pas de saut quand la barre d'adresse bouge)
  var VH = window.innerHeight, VW = window.innerWidth;
  window.addEventListener('resize', function () {
    if (window.innerWidth === VW) return; // seule la hauteur a changé : on ne recalcule rien
    VW = window.innerWidth; VH = window.innerHeight;
    root.style.setProperty('--vh', VH / 100 + 'px');
    layoutGrid(); onScroll();
  });

  /* En-tête + services (photo qui change quand le titre suivant arrive au milieu de l'écran) */
  var top = $('#top'), titles = $$('.svc-item h3'), frames = $$('.svc-frame img'), svcN = $('[data-svc-n]'), cur = 0, tick = false;
  function onScroll() {
    tick = false;
    top.classList.toggle('solid', window.scrollY > 40);
    var a = 0;
    for (var i = 0; i < titles.length; i++) if (titles[i].getBoundingClientRect().top <= VH * 0.5) a = i;
    if (a !== cur) {
      cur = a;
      frames.forEach(function (im, i) { im.classList.toggle('on', i === a); });
      svcN.textContent = '0' + (a + 1);
    }
  }
  window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(onScroll); } }, { passive: true });

  /* Apparitions au défilement */
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  $$('.rv').forEach(function (el) { io.observe(el); });

  /* Ouvert en ce moment (heure de Paris) : lun-ven 7h-18h, sam 9h-12h */
  try {
    var p = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(new Date());
    var g = function (t) { return p.filter(function (x) { return x.type === t; })[0].value; };
    var d = g('weekday').slice(0, 3), h = +g('hour') + (+g('minute')) / 60;
    var week = ['lun', 'mar', 'mer', 'jeu', 'ven'].indexOf(d) > -1;
    var open = (week && h >= 7 && h < 18) || (d === 'sam' && h >= 9 && h < 12);
    if (open) {
      $('[data-open-dot]').classList.add('on');
      $('[data-open-text]').textContent = 'Ouvert en ce moment, jusqu\'à ' + (week ? '18h' : '12h');
    }
  } catch (e) {}

  /* Sélecteur de matériau */
  var tabs = $$('.mat-tabs [role=tab]');
  function pickMat(i, focus) {
    tabs.forEach(function (t, k) {
      var on = k === i;
      t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
      var panel = document.getElementById(t.getAttribute('aria-controls'));
      panel.hidden = !on; panel.classList.toggle('on', on);
    });
    $$('.mat-imgs img').forEach(function (im, k) { im.classList.toggle('on', k === i); });
    $('.mat-tabs').style.setProperty('--i', i);
    $('[data-matname]').textContent = ['bois', 'PVC', 'aluminium'][i];
    if (focus) tabs[i].focus();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { pickMat(i); });
    t.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') pickMat((i + 1) % 3, true);
      if (e.key === 'ArrowLeft') pickMat((i + 2) % 3, true);
    });
  });

  /* Avant / après : les deux photos de chaque paire sont chargées à l'avance et affichées ensemble */
  var stage = $('#baStage'), view = $('.ba-view'), range = $('.ba-range'), imgB = $('.ba-before'), imgA = $('.ba-after');
  var pairs = {}, baLoaded = null;
  function load(src) { return new Promise(function (ok) { var i = new Image(); i.onload = i.onerror = function () { ok(src); }; i.src = src; if (i.decode) i.decode().then(function () { ok(src); }, function () {}); }); }
  function preloadBA() {
    if (baLoaded) return baLoaded;
    baLoaded = Promise.all(['fenetre', 'terrasse', 'toiture'].map(function (k) {
      pairs[k] = ['assets/img/ap-' + k + '-avant.webp', 'assets/img/ap-' + k + '-apres.webp'];
      return Promise.all(pairs[k].map(load));
    }));
    return baLoaded;
  }
  function showPair(k) { imgB.src = pairs[k][0]; imgA.src = pairs[k][1]; return Promise.all([imgB, imgA].map(function (i) { return i.decode ? i.decode().catch(function () {}) : 0; })); }
  new IntersectionObserver(function (es, o) {
    if (!es[0].isIntersecting) return;
    o.disconnect();
    preloadBA().then(function () { return showPair('fenetre'); }).then(function () { stage.classList.add('ready'); });
  }, { rootMargin: '900px 0px' }).observe(stage);
  range.addEventListener('input', function () { view.style.setProperty('--pos', range.value + '%'); });
  $$('.ba-card').forEach(function (c) {
    c.addEventListener('click', function () {
      if (c.classList.contains('on')) return;
      $$('.ba-card').forEach(function (x) { var on = x === c; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
      stage.classList.add('swap');
      setTimeout(function () {
        preloadBA().then(function () { return showPair(c.dataset.ba); }).then(function () {
          imgB.alt = c.dataset.av; imgA.alt = c.dataset.ap;
          range.value = 50; view.style.setProperty('--pos', '50%');
          stage.classList.remove('swap');
        });
      }, 190);
    });
  });

  /* Réalisations : grille carrée sans trou, filtre, « voir tout », visionneuse */
  var PHOTOS = [
    [13, 'ext', 'Terrasse en bois autour d\'une piscine'], [25, 'int', 'Cuisine et escalier sur mesure'], [48, 'toit', 'Toiture d\'une extension'], [62, 'int', 'Bureau et placards sur mesure'],
    [92, 'ext', 'Terrasse en pin autour d\'une piscine'], [14, 'int', 'Escalier sur mesure'], [21, 'toit', 'Rénovation de toiture'], [37, 'ext', 'Abri voiture en bois'],
    [105, 'int', 'Placards sur mesure'], [89, 'ext', 'Clôture en bois'], [83, 'int', 'Bureau-bibliothèque sur mesure'], [22, 'toit', 'Pose d\'une fenêtre de toit'],
    [47, 'ext', 'Extension avec baie vitrée'], [84, 'int', 'Parquet et baies vitrées'], [64, 'ext', 'Charpente d\'un abri'], [15, 'int', 'Tiroirs sous escalier'],
    [23, 'toit', 'Couverture en tuiles'], [74, 'ext', 'Porte d\'entrée'], [94, 'int', 'Dressing'], [65, 'ext', 'Fenêtre et volets'],
    [104, 'int', 'Rangements sous escalier'], [43, 'toit', 'Charpente en cours de pose'], [93, 'ext', 'Terrasse en pin traité'], [72, 'int', 'Cuisine']
  ];
  var grid = $('#grid'), more = $('#galMore'), filter = 'all', all = false, shown = [];
  function cols() { return VW <= 760 ? 2 : VW <= 1020 ? 3 : 4; }
  function layoutGrid() {
    var c = cols(), list = PHOTOS.filter(function (p) { return filter === 'all' || p[1] === filter; });
    var first = c === 2 ? 4 : c === 3 ? 6 : 8;
    shown = all ? list : list.slice(0, first);
    more.parentNode.hidden = all || list.length <= first;
    more.textContent = 'Voir toutes les réalisations (' + list.length + ')';
    grid.innerHTML = '';
    var rest = shown.length % c;
    shown.forEach(function (p, i) {
      var b = document.createElement('button');
      b.className = 'cell'; b.type = 'button';
      b.style.animationDelay = Math.min(i, 11) * 40 + 'ms';
      b.setAttribute('aria-label', 'Agrandir la photo : ' + p[2]);
      // Dernière ligne incomplète : la dernière photo s'élargit pour combler
      var wide = rest && i === shown.length - 1 ? c - rest + 1 : 1;
      if (wide > 1) { b.style.gridColumn = 'span ' + wide; b.style.aspectRatio = wide === c ? c + ' / 1' : 'auto'; }
      var im = document.createElement('img');
      im.src = 'assets/img/' + (wide > 1 ? 'f-' : 'g-') + p[0] + '.webp'; im.alt = p[2]; im.loading = 'lazy'; im.decoding = 'async';
      var s = document.createElement('span'); s.textContent = p[2];
      b.appendChild(im); b.appendChild(s);
      b.addEventListener('click', function () { openLb(i); });
      grid.appendChild(b);
    });
  }
  $$('.filters button').forEach(function (b) {
    b.addEventListener('click', function () {
      filter = b.dataset.f; all = false;
      $$('.filters button').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
      layoutGrid();
    });
  });
  more.addEventListener('click', function () { all = true; layoutGrid(); });

  var lb = $('#lb'), lbImg = $('img', lb), lbCap = $('figcaption', lb), lbI = 0;
  function openLb(i) {
    lbI = (i + shown.length) % shown.length;
    lbImg.src = 'assets/img/f-' + shown[lbI][0] + '.webp'; lbImg.alt = shown[lbI][2]; lbCap.textContent = shown[lbI][2];
    if (!lb.open) lb.showModal();
  }
  lb.addEventListener('click', function (e) {
    var a = e.target.dataset.lb;
    if (a === 'prev') openLb(lbI - 1); else if (a === 'next') openLb(lbI + 1); else if (a === 'close' || e.target === lb) lb.close();
  });
  lb.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') openLb(lbI - 1); if (e.key === 'ArrowRight') openLb(lbI + 1); });

  /* Liens « devis pour… » : pré-remplissent le formulaire */
  var form = $('#form');
  $$('[data-pick]').forEach(function (a) { a.addEventListener('click', function () { form.projet.value = a.dataset.pick; }); });
  $('[data-pickmat]').addEventListener('click', function () {
    var v = { bois: 'Bois', PVC: 'PVC', aluminium: 'Aluminium' }[$('[data-matname]').textContent];
    $$('input[name=materiau]', form).forEach(function (r) { r.checked = r.value === v; });
  });

  /* Formulaire de devis : DÉMO, rien n'est envoyé, on affiche seulement la confirmation */
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var bad = [form.nom, form.tel].filter(function (f) { var ko = !f.value.trim() || !f.checkValidity(); f.classList.toggle('bad', ko); f.setAttribute('aria-invalid', ko); return ko; });
    $('.form-err', form).hidden = !bad.length;
    if (bad.length) { bad[0].focus(); return; }
    $('[data-ok-name]', form).textContent = form.nom.value.trim().split(' ')[0];
    $('.form-fields', form).hidden = true;
    var ok = $('.form-ok', form); ok.hidden = false; ok.focus();
  });

  /* Barre mobile : cachée tant que les boutons du premier écran (ou le formulaire) sont visibles */
  var bar = $('#bar'), seen = { hero: true, form: false };
  function syncBar() {
    var on = !seen.hero && !seen.form;
    bar.classList.toggle('show', on); bar.setAttribute('aria-hidden', !on);
    $$('a', bar).forEach(function (a) { a.tabIndex = on ? 0 : -1; });
  }
  var bo = new IntersectionObserver(function (es) {
    es.forEach(function (e) { seen[e.target.id === 'heroBtns' ? 'hero' : 'form'] = e.isIntersecting; });
    syncBar();
  });
  bo.observe($('#heroBtns')); bo.observe(form);

  layoutGrid(); onScroll();
})();
