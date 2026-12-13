(function () {
  var $ = function (id) { return document.getElementById(id); };
  var AV_KEY = 'profile-pic', LEGACY_KEY = 'posts-v1';
  var avatar = $('avatar'), mAv = $('mAv');
  var posts = [];
  var draft = { photos: [], videos: [], voices: [] };

  var idb = null;
  function openDB(cb) {
    try {
      var rq = indexedDB.open('feed-db', 1);
      rq.onupgradeneeded = function () { rq.result.createObjectStore('posts', { keyPath: 'id' }); };
      rq.onsuccess = function () { idb = rq.result; cb(); };
      rq.onerror = function () { cb(); };
      rq.onblocked = function () { cb(); };
    } catch (e) { cb(); }
  }
  function idbAll(cb) {
    if (!idb) return cb([]);
    try {
      var r = idb.transaction('posts').objectStore('posts').getAll();
      r.onsuccess = function () { cb(r.result || []); };
      r.onerror = function () { cb([]); };
    } catch (e) { cb([]); }
  }
  function idbPut(p) { if (!idb) return; try { var t = idb.transaction('posts', 'readwrite'); t.onabort = function () { alert('Your phone could not save this. Free some storage space and try again.'); }; t.objectStore('posts').put(p); } catch (e) { alert('Your phone could not save this. Free some storage space and try again.'); } }
  function idbDel(id) { if (!idb) return; try { idb.transaction('posts', 'readwrite').objectStore('posts').delete(id); } catch (e) {} }

  var picked = {};
  function picDB(cb) {
    try {
      var rq = indexedDB.open('profile-db', 1);
      rq.onupgradeneeded = function () { rq.result.createObjectStore('pics'); };
      rq.onsuccess = function () { cb(rq.result); };
      rq.onerror = rq.onblocked = function () { cb(null); };
    } catch (e) { cb(null); }
  }
  function savePic(key, u) {
    picked[key] = true;
    function fallback() {
      try { localStorage.setItem(key, u); } catch (e) { alert('This picture is too big to save. It will be gone when you close the app. Please choose a smaller one.'); return; }
      picDB(function (db) { if (db) try { db.transaction('pics', 'readwrite').objectStore('pics').delete(key); } catch (e) {} });
    }
    picDB(function (db) {
      if (!db) return fallback();
      try {
        var t = db.transaction('pics', 'readwrite');
        t.objectStore('pics').put(u, key);
        t.oncomplete = function () { try { localStorage.removeItem(key); } catch (e) {} };
        t.onabort = fallback;
      } catch (e) { fallback(); }
    });
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
  }
  function loadPic(key, cb) {
    picDB(function (db) {
      if (!db) return;
      try {
        var r = db.transaction('pics').objectStore('pics').get(key);
        r.onsuccess = function () { var u = r.result; if (!picked[key] && u && String(u).indexOf('data:image/') === 0) cb(u); };
      } catch (e) {}
    });
  }

  var DEFAULT_SVG = '<svg viewBox="0 0 56 56"><rect width="56" height="56" fill="#dfe3e8"/><circle cx="28" cy="22" r="10" fill="#fff"/><path d="M8 56c0-12 9-20 20-20s20 8 20 20z" fill="#fff"/></svg>';
  var avatarSrc = '';
  function paintAvatar(el) {
    el.textContent = '';
    if (avatarSrc) { var i = new Image(); i.alt = ''; i.src = avatarSrc; el.appendChild(i); }
    else el.innerHTML = DEFAULT_SVG;
  }
  function paintAvatars() {
    paintAvatar(avatar); paintAvatar(mAv);
    document.querySelectorAll('.post .avatar').forEach(paintAvatar);
  }
  try { var sv = localStorage.getItem(AV_KEY); if (sv && sv.indexOf('data:image/') === 0) avatarSrc = sv; } catch (e) {}
  paintAvatars();
  loadPic(AV_KEY, function (u) { avatarSrc = u; paintAvatars(); });

  function loadImg(file, cb) {
    var r = new FileReader();
    r.onload = function () { var im = new Image(); im.onload = function () { cb(im); }; im.src = r.result; };
    r.readAsDataURL(file);
  }
  avatar.onclick = function () { $('fAvatar').click(); };
  var BAN_KEY = 'profile-banner', topBar = document.querySelector('.top');
  function inkFor(u) {
    var im = new Image();
    im.onload = function () {
      try {
        var c = document.createElement('canvas'); c.width = 24; c.height = 24;
        var x = c.getContext('2d'); x.drawImage(im, 0, 0, 24, 24);
        var d = x.getImageData(0, 0, 24, 24).data, s = 0;
        for (var i = 0; i < d.length; i += 4) s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        topBar.classList.toggle('dark', s / (d.length / 4) < 140);
      } catch (e) {}
    };
    im.src = u;
  }
  function bannerPaint(u) {
    try { u = u || localStorage.getItem(BAN_KEY); } catch (e) { u = ''; }
    if (u && String(u).indexOf('data:image/') === 0) { topBar.style.backgroundImage = 'url("' + u + '")'; topBar.classList.add('hasban'); inkFor(u); }
  }
  bannerPaint();
  loadPic(BAN_KEY, bannerPaint);
  topBar.onclick = function (e) { if (e.target === topBar) $('fBanner').click(); };
  var NAME_KEY = 'profile-name', nameEl = $('nm'), profName = 'You';
  function applyName(v) { profName = v; nameEl.textContent = v; var m = $('mName'); if (m) m.textContent = v; }
  try { var sn = localStorage.getItem(NAME_KEY); if (sn) applyName(sn); } catch (e) {}
  picDB(function (db) {
    if (!db) return;
    try {
      var r = db.transaction('pics').objectStore('pics').get(NAME_KEY);
      r.onsuccess = function () { if (r.result) { applyName(String(r.result)); renderFeed(); } };
    } catch (e) {}
  });
  nameEl.onclick = function () {
    if (nameEl.isContentEditable) return;
    nameEl.contentEditable = 'true'; nameEl.classList.add('ed'); nameEl.focus();
    var rg = document.createRange(); rg.selectNodeContents(nameEl);
    var sl = window.getSelection(); sl.removeAllRanges(); sl.addRange(rg);
  };
  function nameDone() {
    if (!nameEl.isContentEditable) return;
    var v = nameEl.textContent.replace(/\s+/g, ' ').trim().slice(0, 30) || 'You';
    applyName(v); nameEl.contentEditable = 'false'; nameEl.classList.remove('ed');
    try { localStorage.setItem(NAME_KEY, v); } catch (e) {}
    picDB(function (db) { if (db) try { db.transaction('pics', 'readwrite').objectStore('pics').put(v, NAME_KEY); } catch (e) {} });
    renderFeed();
  }
  nameEl.onblur = nameDone;
  nameEl.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); nameEl.blur(); } };
  nameEl.onpaste = function (e) { e.preventDefault(); var t = ((e.clipboardData || window.clipboardData).getData('text') || '').replace(/\s+/g, ' '); document.execCommand('insertText', false, t); };
  $('fBanner').onchange = function (e) {
    var f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    function keep(u) { savePic(BAN_KEY, u); bannerPaint(u); }
    if (f.type === 'image/gif') { var gr = new FileReader(); gr.onload = function () { keep(gr.result); }; gr.readAsDataURL(f); return; }
    loadImg(f, function (im) {
      var w = Math.min(1000, im.width), h = Math.max(1, Math.round(im.height * w / im.width));
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(im, 0, 0, w, h);
      keep(c.toDataURL('image/jpeg', 0.82));
    });
  };
  $('fAvatar').onchange = function (e) {
    var f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    if (f.type === 'image/gif') {
      var gr = new FileReader();
      gr.onload = function () {
        avatarSrc = gr.result;
        savePic(AV_KEY, avatarSrc);
        paintAvatars();
      };
      gr.readAsDataURL(f);
      return;
    }
    loadImg(f, function (im) {
      var side = Math.min(im.width, im.height), out = 192;
      var c = document.createElement('canvas'); c.width = out; c.height = out;
      c.getContext('2d').drawImage(im, (im.width - side) / 2, (im.height - side) / 2, side, side, 0, 0, out, out);
      avatarSrc = c.toDataURL('image/jpeg', 0.85);
      savePic(AV_KEY, avatarSrc);
      paintAvatars();
    });
  };

  var ov = $('ov'), mText = $('mText'), note = $('note');
  function say(t) { note.textContent = t || ''; }
  var baseH = window.innerHeight, guessKb = false, guessT = null;
  var touch = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  try { if (navigator.virtualKeyboard) navigator.virtualKeyboard.overlaysContent = true; } catch (e) {}
  function fit() {
    var vv = window.visualViewport, ih = window.innerHeight;
    var typing = document.activeElement === mText;
    if (!typing) baseH = Math.max(ih, vv ? vv.height : 0);
    var h = vv ? Math.min(vv.height, ih) : ih;
    try {
      var vk = navigator.virtualKeyboard;
      if (vk && vk.boundingRect && vk.boundingRect.height > 0) h = Math.min(h, ih - vk.boundingRect.height);
    } catch (e) {}
    var real = h < baseH - 120;
    if (!real && typing && guessKb) h = Math.max(240, baseH - Math.round(Math.max(screen.height, screen.width * 1.2) * 0.375));
    ov.style.height = h + 'px';
    ov.style.top = (vv ? vv.offsetTop : 0) + 'px';
    ov.classList.toggle('kb', real || (typing && guessKb));
    if (typing && (real || guessKb)) { try { mText.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
  }
  function fitSoon() {
    fit(); setTimeout(fit, 120); setTimeout(fit, 350); setTimeout(fit, 700);
    clearTimeout(guessT);
    if (document.activeElement === mText && touch) {
      guessT = setTimeout(function () {
        var vv = window.visualViewport, h = vv ? Math.min(vv.height, window.innerHeight) : window.innerHeight;
        guessKb = document.activeElement === mText && h >= baseH - 120;
        fit();
      }, 600);
    } else { guessKb = false; fit(); }
  }
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', fit);
    window.visualViewport.addEventListener('scroll', fit);
  }
  window.addEventListener('resize', fit);
  try { if (navigator.virtualKeyboard) navigator.virtualKeyboard.addEventListener('geometrychange', fit); } catch (e) {}
  mText.addEventListener('focus', fitSoon);
  mText.addEventListener('blur', fitSoon);
  function releaseKb() { if (document.activeElement === mText) mText.blur(); guessKb = false; clearTimeout(guessT); fit(); }
  document.addEventListener('pointerdown', function (e) {
    if (ov.hidden || e.target === mText || !guessKb) return;
    if (e.target.closest && e.target.closest('button, .opts, input, audio, video')) return;
    releaseKb();
  }, true);
  mText.addEventListener('pointerup', function () { if (!guessKb) fitSoon(); });
  function openModal() { document.documentElement.classList.add('composing'); ov.hidden = false; document.body.style.overflow = 'hidden'; if (location.hash !== '#compose') { try { location.hash = 'compose'; } catch (e) {} } fit(); paintAvatars(); say(''); setTimeout(function () { mText.focus(); fit(); }, 30); }
  function hideModal() { stopAudio(); guessKb = false; try { mText.blur(); } catch (e) {} document.documentElement.classList.remove('composing'); ov.hidden = true; document.body.style.overflow = ''; if (editingId) endEdit(); }
  function closeModal() { hideModal(); if (location.hash === '#compose') { try { history.back(); } catch (e) {} } }
  var editingId = null, stash = null;
  function endEdit() {
    if (!editingId) return;
    editingId = null;
    draft = stash ? stash.draft : { photos: [], videos: [], voices: [] };
    mText.value = stash ? stash.text : '';
    stash = null;
    $('mTitle').textContent = 'Create post'; $('post').textContent = 'Post';
    renderDraft(); update();
  }
  function openEdit(p) {
    stash = { text: mText.value, draft: draft };
    editingId = p.id;
    draft = { photos: (p.photos || []).slice(), videos: (p.videos || []).slice(), voices: (p.voices || []).slice() };
    mText.value = p.text || '';
    $('mTitle').textContent = 'Edit post'; $('post').textContent = 'Save';
    renderDraft(); update(); openModal();
  }
  $('open').onclick = openModal;
  $('close').onclick = closeModal;
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !ov.hidden) closeModal(); });

  function canPost() { return mText.value.trim() || draft.photos.length || draft.videos.length || draft.voices.length; }
  function update() { $('post').classList.toggle('on', !!canPost()); }
  mText.addEventListener('input', update);

  function videoEl(blob) {
    var v = document.createElement('video');
    v.controls = true; v.playsInline = true; v.preload = 'metadata';
    v.setAttribute('playsinline', '');
    var failed = false;
    v.addEventListener('error', function () {
      if (failed) return; failed = true;
      var fr = new FileReader();
      fr.onload = function () { v.src = fr.result; };
      fr.readAsDataURL(blob);
    });
    try { v.src = URL.createObjectURL(blob) + '#t=0.1'; } catch (e) { v.dispatchEvent(new Event('error')); }
    return v;
  }
  var curAudio = null;
  function stopAudio() { if (curAudio) { try { curAudio.pause(); } catch (e) {} curAudio = null; } }
  function audioCard(u) {
    var PLAY = '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>';
    var PAUSE = '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
    var a = new Audio(); a.preload = 'metadata'; a.src = u;
    var w = document.createElement('div'); w.className = 'ac';
    var b = document.createElement('button'); b.className = 'acp'; b.innerHTML = PLAY; b.setAttribute('aria-label', 'Play');
    var ln = document.createElement('div'); ln.className = 'acl';
    var fill = document.createElement('b'); ln.appendChild(fill);
    w.appendChild(b); w.appendChild(ln);
    var raf = 0;
    function sync() { var d = a.duration; fill.style.width = (isFinite(d) && d > 0 ? Math.min(100, a.currentTime / d * 100) : 0) + '%'; }
    function loop() { sync(); if (!a.paused) raf = requestAnimationFrame(loop); }
    b.onclick = function (e) {
      e.stopPropagation();
      if (a.paused) { if (curAudio && curAudio !== a) curAudio.pause(); curAudio = a; var pr = a.play(); if (pr && pr.catch) pr.catch(function () {}); }
      else a.pause();
    };
    a.onplay = function () { b.innerHTML = PAUSE; b.setAttribute('aria-label', 'Pause'); loop(); };
    a.onpause = function () { b.innerHTML = PLAY; b.setAttribute('aria-label', 'Play'); cancelAnimationFrame(raf); sync(); };
    a.onended = function () { b.innerHTML = PLAY; a.currentTime = 0; sync(); };
    a.ondurationchange = sync; a.onseeked = sync;
    a.onloadedmetadata = function () {
      if (a.duration === Infinity) { a.currentTime = 1e101; a.ontimeupdate = function () { a.ontimeupdate = null; a.currentTime = 0; sync(); }; }
      else sync();
    };
    ln.onclick = function (e) {
      e.stopPropagation();
      var d = a.duration; if (!isFinite(d) || d <= 0) return;
      var r = ln.getBoundingClientRect(); a.currentTime = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * d; sync();
    };
    sync();
    return w;
  }
  function removable(el, cls, onx) {
    var d = document.createElement('div'); d.className = 'dm' + (cls ? ' ' + cls : '');
    d.appendChild(el);
    var x = document.createElement('button'); x.className = 'dx'; x.textContent = cls ? 'Remove audio' : '×'; x.setAttribute('aria-label', 'Remove');
    x.onclick = onx; d.appendChild(x); return d;
  }
  function renderDraft() {
    stopAudio(); var pv = $('previews'); pv.textContent = '';
    draft.photos.forEach(function (u, i) {
      var im = new Image(); im.alt = 'Photo'; im.src = u;
      pv.appendChild(removable(im, '', function () { draft.photos.splice(i, 1); renderDraft(); update(); }));
    });
    draft.videos.forEach(function (v, i) {
      var el;
      if (v && v.blob) el = videoEl(v.blob);
      else { el = document.createElement('div'); el.className = 'tag'; el.style.margin = '0'; el.textContent = '🎬 ' + (typeof v === 'string' ? v : 'Video'); }
      pv.appendChild(removable(el, '', function () { draft.videos.splice(i, 1); renderDraft(); update(); }));
    });
    draft.voices.forEach(function (u, i) {
      pv.appendChild(removable(audioCard(u), 'aud', function () { draft.voices.splice(i, 1); renderDraft(); update(); }));
    });
  }

  $('bPhoto').onclick = function () { $('fPhoto').click(); };
  $('fPhoto').onchange = function (e) {
    var files = Array.prototype.slice.call(e.target.files); e.target.value = '';
    files.forEach(function (f) {
      if (f.type === 'image/gif') {
        var fr = new FileReader();
        fr.onload = function () { draft.photos.push(fr.result); renderDraft(); update(); };
        fr.readAsDataURL(f);
        return;
      }
      loadImg(f, function (im) {
        var sc = Math.min(1080 / im.width, 1080 / im.height, 1);
        var c = document.createElement('canvas'); c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc);
        var cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height); cx.drawImage(im, 0, 0, c.width, c.height);
        draft.photos.push(c.toDataURL('image/jpeg', 0.85)); renderDraft(); update();
      });
    });
  };
  $('bVideo').onclick = function () { $('fVideo').click(); };
  $('fVideo').onchange = function (e) {
    var f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    draft.videos.push({ name: f.name || 'Video', blob: f }); renderDraft(); update();
  };

  $('bAudio').onclick = function () { $('fAudio').click(); };
  $('fAudio').onchange = function (e) {
    var files = Array.prototype.slice.call(e.target.files); e.target.value = '';
    files.forEach(function (f) {
      var fr = new FileReader();
      fr.onload = function () {
        var u = String(fr.result);
        if (u.indexOf('data:audio/') !== 0) u = u.replace(/^data:[^,]*,/, 'data:audio/mpeg;base64,');
        draft.voices.push(u); renderDraft(); update();
      };
      fr.readAsDataURL(f);
    });
  };

  var rec = null, chunks = [], tick = null, secs = 0;
  function voiceBtn(on) {
    $('bVoice').classList.toggle('rec', on);
    $('voiceLbl').textContent = on ? '■ Stop ' + Math.floor(secs / 60) + ':' + ('0' + (secs % 60)).slice(-2) : 'Voice';
  }
  $('bVoice').onclick = function () {
    if (rec) { rec.stop(); return; }
    say('');
    if (!navigator.mediaDevices || !window.MediaRecorder) { say('Voice recording isn’t available here.'); return; }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      chunks = []; secs = 0;
      var r = new MediaRecorder(stream); rec = r;
      r.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      r.onstop = function () {
        stream.getTracks().forEach(function (t) { t.stop(); });
        clearInterval(tick); rec = null; voiceBtn(false);
        var fr = new FileReader();
        fr.onload = function () {
          if (String(fr.result).indexOf('data:audio/') === 0) { draft.voices.push(fr.result); renderDraft(); update(); }
        };
        fr.readAsDataURL(new Blob(chunks, { type: r.mimeType || 'audio/webm' }));
      };
      r.start(); voiceBtn(true);
      tick = setInterval(function () { secs++; voiceBtn(true); }, 1000);
    }).catch(function () { say('Microphone isn’t available. Check the permission and try again.'); });
  };

  function ago(ts) {
    var s = Math.floor((Date.now() - ts) / 1000);
    if (s < 60) return 'Just now';
    if (s < 3600) return Math.floor(s / 60) + 'm';
    if (s < 86400) return Math.floor(s / 3600) + 'h';
    return new Date(ts).toLocaleDateString();
  }
  var editing = {};
  function fmtDate(ts) {
    if (Date.now() - ts < 60000) return 'Just now';
    var d = new Date(ts), now = new Date();
    var o = { month: 'short', day: 'numeric' };
    if (d.getFullYear() !== now.getFullYear()) o.year = 'numeric';
    return d.toLocaleDateString(undefined, o) + ' at ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }
  var toast = document.createElement('div'); toast.className = 'toast'; toast.hidden = true; document.body.appendChild(toast);
  var toastT = null;
  function showToast(t) { toast.textContent = t; toast.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { toast.hidden = true; }, 1800); }
  function copyText(t) {
    if (!t) { showToast('No text to copy'); return; }
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); showToast('Copied'); } catch (e) { showToast('Couldn’t copy'); }
      ta.remove();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { showToast('Copied'); }, fallback);
    else fallback();
  }
  function svg(p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>'; }
  var ICONS = {
    edit: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>'),
    save: svg('<path d="M6 3h12v18l-6-4-6 4z"/>'),
    copy: svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
    trash: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>')
  };
  var menu = document.createElement('div'); menu.className = 'pmenu'; menu.hidden = true; document.body.appendChild(menu);
  function closeMenu() { menu.hidden = true; menu.textContent = ''; unlift(); }
  document.addEventListener('click', function (e) { if (!menu.hidden && !menu.contains(e.target) && Date.now() - liftAt > 400) closeMenu(); });
  window.addEventListener('scroll', closeMenu, true);
  window.addEventListener('resize', closeMenu);
  var liftBg = null, liftCard = null, liftSrc = null, liftAt = 0;
  function unlift() {
    if (liftBg) { liftBg.remove(); liftBg = null; }
    if (liftCard) { liftCard.remove(); liftCard = null; }
    if (liftSrc) { liftSrc.style.visibility = ''; liftSrc = null; }
  }
  function liftPost(el, p) {
    closeMenu();
    var r = el.getBoundingClientRect(), vh = window.innerHeight;
    var vw = window.innerWidth, w = Math.min(vw - 32, 600);
    liftBg = document.createElement('div'); liftBg.className = 'lift-bg';
    liftCard = el.cloneNode(true); liftCard.classList.add('lift-card');
    liftCard.style.cssText = 'left:' + Math.round((vw - w) / 2) + 'px;top:' + Math.round(r.top) + 'px;width:' + w + 'px;max-height:' + (vh - 40) + 'px;';
    document.body.appendChild(liftBg); document.body.appendChild(liftCard);
    var ch = Math.min(liftCard.offsetHeight, vh - 40);
    liftCard.style.top = Math.round(Math.max(20, Math.min(r.top, vh - ch - 20))) + 'px';
    liftSrc = el; el.style.visibility = 'hidden'; liftAt = Date.now();
    liftBg.onclick = function () { if (Date.now() - liftAt > 400) unlift(); };
  }

  var lgF = null, lgI = null;
  (function () {
    var ua = navigator.userAgent;
    if (!/Chrome\//.test(ua) || /CriOS|FxiOS|iPhone|iPad/.test(ua)) return;
    var mapSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none"><defs><linearGradient id="r" x1="100%" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#0000"/><stop offset="1" stop-color="red"/></linearGradient><linearGradient id="b" x1="0" y1="0" x2="0" y2="100%"><stop offset="0" stop-color="#0000"/><stop offset="1" stop-color="blue"/></linearGradient></defs><rect width="100" height="100" fill="black"/><rect width="100" height="100" fill="url(#r)"/><rect width="100" height="100" fill="url(#b)" style="mix-blend-mode:difference"/><rect x="9" y="9" width="82" height="82" rx="16" fill="hsl(0 0% 50% / .93)" style="filter:blur(6px)"/></svg>';
    var holder = document.createElement('div');
    holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    holder.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0"><filter id="lg" filterUnits="userSpaceOnUse" x="0" y="0" width="224" height="200" color-interpolation-filters="sRGB"><feImage id="lgmap" x="0" y="0" width="224" height="200" preserveAspectRatio="none" result="m"/><feDisplacementMap in="SourceGraphic" in2="m" scale="26" xChannelSelector="R" yChannelSelector="B"/></filter></svg>';
    document.body.appendChild(holder);
    lgF = holder.querySelector('filter'); lgI = holder.querySelector('#lgmap');
    lgI.setAttribute('href', 'data:image/svg+xml,' + encodeURIComponent(mapSvg));
    document.documentElement.classList.add('refract');
  })();
  function glassSize() {
    if (!lgF) return;
    var w = menu.offsetWidth, h = menu.offsetHeight;
    lgF.setAttribute('width', w); lgF.setAttribute('height', h);
    lgI.setAttribute('width', w); lgI.setAttribute('height', h);
  }
  function menuItem(icon, label, fn, danger) {
    var b = document.createElement('button'); b.className = 'mi' + (danger ? ' danger' : '');
    b.innerHTML = ICONS[icon] + '<span></span>'; b.lastChild.textContent = label;
    b.onclick = function (e) { e.stopPropagation(); fn(); };
    return b;
  }
  function askDelete(p) {
    menu.textContent = '';
    var q = document.createElement('div'); q.className = 'mq'; q.textContent = 'Delete this post?'; menu.appendChild(q);
    var row = document.createElement('div'); row.className = 'mrow';
    var c = document.createElement('button'); c.textContent = 'Cancel'; c.onclick = function (e) { e.stopPropagation(); closeMenu(); };
    var d = document.createElement('button'); d.className = 'danger'; d.textContent = 'Delete';
    d.onclick = function (e) { e.stopPropagation(); posts = posts.filter(function (x) { return x.id !== p.id; }); idbDel(p.id); closeMenu(); renderFeed(); };
    row.appendChild(c); row.appendChild(d); menu.appendChild(row); glassSize();
  }
  function openMenu(btn, p) {
    menu.textContent = '';
    menu.appendChild(menuItem('edit', 'Edit post', function () { closeMenu(); openEdit(p); }));
    menu.appendChild(menuItem('copy', 'Copy text', function () { closeMenu(); copyText(p.text || ''); }));
    menu.appendChild(menuItem('trash', 'Delete post', function () { askDelete(p); }, true));
    menu.hidden = false; glassSize();
    var r = btn.getBoundingClientRect(), h = menu.offsetHeight;
    var top = r.bottom + 4;
    if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 4);
    menu.style.top = top + 'px';
    menu.style.right = Math.max(8, window.innerWidth - r.right) + 'px';
  }
  function editBox(p) {
    var w = document.createElement('div'); w.className = 'ebox';
    var ta = document.createElement('textarea'); ta.value = p.text || '';
    var row = document.createElement('div'); row.className = 'erow';
    var c = document.createElement('button'); c.textContent = 'Cancel'; c.onclick = function () { delete editing[p.id]; renderFeed(); };
    var s = document.createElement('button'); s.className = 'save'; s.textContent = 'Save';
    s.onclick = function () { p.text = ta.value.trim(); p.edited = true; idbPut(p); delete editing[p.id]; renderFeed(); };
    row.appendChild(c); row.appendChild(s); w.appendChild(ta); w.appendChild(row);
    setTimeout(function () { ta.focus(); }, 0);
    return w;
  }

  var vw = document.createElement('div'); vw.className = 'viewer'; vw.hidden = true; document.body.appendChild(vw);
  function hideViewer() { vw.hidden = true; vw.textContent = ''; if (ov.hidden) document.body.style.overflow = ''; }
  function closeViewer() { hideViewer(); if (location.hash === '#viewer') { try { history.back(); } catch (e) {} } }
  window.addEventListener('hashchange', function () {
    if (location.hash !== '#compose' && !ov.hidden) hideModal();
    if (location.hash !== '#viewer' && !vw.hidden) hideViewer();
  });
  try { if (location.hash === '#compose' || location.hash === '#viewer') history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  function openViewer(list, idx) {
    vw.textContent = '';
    var strip = document.createElement('div'); strip.className = 'vstrip';
    list.forEach(function (u) {
      var s = document.createElement('div'); s.className = 'vs';
      var im = new Image(); im.alt = 'Photo'; im.src = u; s.appendChild(im); strip.appendChild(s);
    });
    vw.onclick = closeViewer;
    var dots = document.createElement('div'); dots.className = 'vdots';
    if (list.length > 1) list.forEach(function () { dots.appendChild(document.createElement('span')); });
    function mark() {
      var i = Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth));
      Array.prototype.forEach.call(dots.children, function (s, k) { s.className = k === i ? 'on' : ''; });
    }
    strip.addEventListener('scroll', mark);
    vw.appendChild(strip); vw.appendChild(dots); vw.hidden = false; document.body.style.overflow = 'hidden';
    strip.scrollLeft = idx * strip.clientWidth; mark();
    if (location.hash !== '#viewer') { try { location.hash = 'viewer'; } catch (e) {} }
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !vw.hidden) closeViewer(); });

  function photoGrid(list) {
    var shown = Math.min(list.length, 9);
    var g = document.createElement('div'); g.className = 'pgrid g' + (shown === 4 ? 4 : shown === 1 ? 1 : 3);
    for (var k = 0; k < shown; k++) (function (k) {
      var cell = document.createElement('div'); cell.className = 'pc';
      var im = new Image(); im.alt = 'Photo'; im.src = list[k]; cell.appendChild(im);
            cell.onclick = function () { openViewer(list, k); };
      g.appendChild(cell);
    })(k);
    return g;
  }
  function renderFeed() {
    stopAudio(); var feed = $('feed'); feed.textContent = '';
    posts.slice().sort(function (a, b) { return b.ts - a.ts; }).forEach(function (p) {
      var c = document.createElement('div'); c.className = 'post';
      var av = document.createElement('div'); av.className = 'avatar';
      var body = document.createElement('div'); body.className = 'pbody';
      var n = document.createElement('div'); n.className = 'pn'; n.textContent = profName;
      body.appendChild(n);
      var t = document.createElement('div'); t.className = 'pt'; t.textContent = fmtDate(p.ts) + (p.saved ? ' · Saved' : '');
      var d = document.createElement('button'); d.className = 'pdel'; d.title = 'More options'; d.setAttribute('aria-label', 'More options');
      d.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
      d.onclick = function (ev) { ev.stopPropagation(); openMenu(d, p); };
      (function () {
        var lt = 0, lx = 0, ly = 0, fired = false;
        c.addEventListener('touchstart', function (e) {
          fired = false; clearTimeout(lt);
          if (e.target.closest('button, video, audio, textarea, .ac')) return;
          var t = e.touches[0]; lx = t.clientX; ly = t.clientY;
          lt = setTimeout(function () { fired = true; liftPost(c, p); }, 500);
        }, { passive: true });
        c.addEventListener('touchmove', function (e) { var t = e.touches[0]; if (Math.abs(t.clientX - lx) > 10 || Math.abs(t.clientY - ly) > 10) clearTimeout(lt); }, { passive: true });
        ['touchend', 'touchcancel'].forEach(function (n) { c.addEventListener(n, function () { clearTimeout(lt); }, { passive: true }); });
        c.addEventListener('contextmenu', function (e) { e.preventDefault(); });
        c.addEventListener('click', function (e) { if (fired) { fired = false; e.stopPropagation(); e.preventDefault(); } }, true);
      })();
      if (editing[p.id]) { body.appendChild(editBox(p)); }
      else if (p.text) { var tx = document.createElement('div'); tx.className = 'ptext'; tx.textContent = p.text; body.appendChild(tx); }
      var md = document.createElement('div'); md.className = 'pmedia';
      var phs = (p.photos || []).filter(function (u) { return String(u).indexOf('data:image/') === 0; });
      if (phs.length) md.appendChild(photoGrid(phs));
      (p.videos || []).forEach(function (v) {
        if (v && v.blob) md.appendChild(videoEl(v.blob));
        else { var g = document.createElement('div'); g.className = 'tag'; var s = document.createElement('span'); s.textContent = '🎬 ' + (typeof v === 'string' ? v : 'Video'); g.appendChild(s); md.appendChild(g); }
      });
      (p.voices || []).forEach(function (u) { if (String(u).indexOf('data:audio/') === 0) md.appendChild(audioCard(u)); });
      body.appendChild(md);
      var ft = document.createElement('div'); ft.className = 'pfoot'; ft.appendChild(t); ft.appendChild(d); body.appendChild(ft);
      c.appendChild(av); c.appendChild(body);
      feed.appendChild(c);
      paintAvatar(av);
    });
    wnSync();
  }

  var wn = document.querySelector('.wn'), wnT = 0, wnShown = false, tY = null;
  function wnArm() { clearTimeout(wnT); wnT = setTimeout(function () { wnShown = false; wn.classList.add('off'); }, 5000); }
  function wnSync() {
    clearTimeout(wnT);
    if (!posts.length) { wnShown = false; wn.classList.remove('off'); return; }
    if (wnShown) wnArm(); else wn.classList.add('off');
  }
  function wnShow() {
    if (!posts.length || !ov.hidden || !vw.hidden) return;
    wnShown = true; wn.classList.remove('off'); wnArm();
  }
  function atTop() { return (window.scrollY || document.documentElement.scrollTop || 0) <= 2; }
  document.addEventListener('touchstart', function (e) { tY = e.touches[0].clientY; if (wnShown) wnArm(); }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (tY === null) return;
    if (e.touches[0].clientY - tY > 24 && e.target.closest && e.target.closest('.top')) { tY = null; wnShow(); }
    else if (wnShown) wnArm();
  }, { passive: true });
  document.addEventListener('touchend', function () { tY = null; }, { passive: true });
  window.addEventListener('scroll', function () { if (wnShown) wnArm(); }, { passive: true });
  window.addEventListener('wheel', function () { if (wnShown) wnArm(); }, { passive: true });

  window.sachysBack = function () {
    if (!menu.hidden) { closeMenu(); return true; }
    if (!vw.hidden) { closeViewer(); return true; }
    if (!ov.hidden) { closeModal(); return true; }
    var ids = Object.keys(editing);
    if (ids.length) { ids.forEach(function (k) { delete editing[k]; }); renderFeed(); return true; }
    return false;
  };
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
  openDB(function () {
    idbAll(function (list) {
      posts = list;
      try {
        var old = JSON.parse(localStorage.getItem(LEGACY_KEY) || '[]');
        if (Array.isArray(old) && old.length) {
          old.forEach(function (p) { if (p && p.id && !posts.some(function (x) { return x.id === p.id; })) { posts.push(p); idbPut(p); } });
          localStorage.removeItem(LEGACY_KEY);
        }
      } catch (e) {}
      renderFeed();
    });
  });

  $('post').onclick = function () {
    if (!canPost()) return;
    if (rec) rec.stop();
    if (editingId) {
      var ep = posts.filter(function (x) { return x.id === editingId; })[0];
      if (ep) { ep.text = mText.value.trim(); ep.photos = draft.photos; ep.videos = draft.videos; ep.voices = draft.voices; ep.edited = true; idbPut(ep); }
      endEdit(); renderFeed(); closeModal(); return;
    }
    var p = { id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text: mText.value.trim(), photos: draft.photos, videos: draft.videos, voices: draft.voices, ts: Date.now() };
    posts.push(p); idbPut(p); renderFeed();
    draft = { photos: [], videos: [], voices: [] };
    mText.value = ''; renderDraft(); update(); closeModal();
  };
})();
