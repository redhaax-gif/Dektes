(function () {
  'use strict';

  function classifyError(err) {
    if (err && (err.name === 'SecurityError' || err.name === 'NotAllowedError')) {
      return { value: 'Accès refusé', state: 'blocked' };
    }
    return { value: 'Indéterminé', state: 'unknown' };
  }

  function safePut(put, id, fn) {
    try {
      var res = fn();
      put(id, res.value, res.state);
    } catch (err) {
      var fb = classifyError(err);
      put(id, fb.value, fb.state);
    }
  }

  async function safePutAsync(put, id, fn) {
    try {
      var res = await fn();
      put(id, res.value, res.state);
    } catch (err) {
      var fb = classifyError(err);
      put(id, fb.value, fb.state);
    }
  }

  function mm(query) {
    if (typeof window.matchMedia !== 'function') return null;
    try {
      return window.matchMedia(query).matches;
    } catch (_) {
      return null;
    }
  }

  function detectUaFamily(ua) {
    if (/Firefox\//i.test(ua)) return 'Firefox';
    if (/Edg\//i.test(ua)) return 'Chromium/Edge';
    if (/Chrome\//i.test(ua) || /Chromium\//i.test(ua)) return 'Chromium';
    if (/Safari\//i.test(ua)) return 'WebKit';
    return 'Autre';
  }

  function detectOsFamily(raw) {
    var s = String(raw || '').toLowerCase();
    if (!s) return '';
    if (s.indexOf('android') !== -1) return 'Android';
    if (s.indexOf('iphone') !== -1 || s.indexOf('ipad') !== -1 || s.indexOf('ios') !== -1) return 'iOS';
    if (s.indexOf('win') !== -1) return 'Windows';
    if (s.indexOf('mac') !== -1) return 'macOS';
    if (s.indexOf('linux') !== -1 || s.indexOf('x11') !== -1) return 'Linux';
    return 'Autre';
  }

  function formatUtcOffset(offsetMin) {
    if (offsetMin === 0) return 'UTC+00:00';
    var sign = offsetMin < 0 ? '+' : '-';
    var abs = Math.abs(offsetMin);
    var h = String(Math.floor(abs / 60)).padStart(2, '0');
    var m = String(abs % 60).padStart(2, '0');
    return 'UTC' + sign + h + ':' + m;
  }

  function runWorkerCheck() {
    return new Promise(function (resolve) {
      if (
        typeof Worker !== 'function' ||
        typeof Blob !== 'function' ||
        typeof URL === 'undefined' ||
        typeof URL.createObjectURL !== 'function'
      ) {
        resolve({ value: 'API absente', state: 'absent' });
        return;
      }

      var code =
        'self.onmessage = function () {' +
        '  try {' +
        '    self.postMessage({' +
        '      lang: String(navigator.language || ""),' +
        '      cores: typeof navigator.hardwareConcurrency === "number" ? navigator.hardwareConcurrency : null,' +
        '      tz: new Date().getTimezoneOffset()' +
        '    });' +
        '  } catch (e) {' +
        '    self.postMessage({ err: true });' +
        '  }' +
        '};';

      var blobUrl = '';
      var worker = null;
      var done = false;
      var timer = null;

      function finish(res) {
        if (done) return;
        done = true;
        if (timer !== null) clearTimeout(timer);
        if (worker) {
          try { worker.terminate(); } catch (_) {}
        }
        if (blobUrl) {
          try { URL.revokeObjectURL(blobUrl); } catch (_) {}
        }
        resolve(res);
      }

      try {
        blobUrl = URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
        worker = new Worker(blobUrl);
      } catch (err) {
        finish(classifyError(err));
        return;
      }

      timer = setTimeout(function () {
        finish({ value: 'Délai dépassé', state: 'unknown' });
      }, 1500);

      worker.onmessage = function (ev) {
        var d = ev && ev.data;
        if (!d || d.err) {
          finish({ value: 'Réponse worker indisponible', state: 'unknown' });
          return;
        }
        var diffs = [];
        var mainLang = String(navigator.language || '');
        var mainCores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : null;
        var mainTz = new Date().getTimezoneOffset();
        if (d.lang !== mainLang) diffs.push('langue');
        if (d.cores !== mainCores) diffs.push('cœurs');
        if (d.tz !== mainTz) diffs.push('fuseau');
        if (diffs.length === 0) {
          finish({ value: 'Actifs, cohérents avec la page', state: 'info' });
        } else {
          finish({ value: 'Écart détecté (' + diffs.join(', ') + ')', state: 'visible' });
        }
      };

      worker.onerror = function () {
        finish({ value: 'Worker indisponible', state: 'unknown' });
      };

      try {
        worker.postMessage('ping');
      } catch (err) {
        finish(classifyError(err));
      }
    });
  }

  window.scanBrowser = async function (put) {
    if (typeof put !== 'function') {
      throw new TypeError('put doit être une fonction');
    }

    // --- Navigateur et système (IDs 33 à 46) ---

    // 33: Agent utilisateur JavaScript
    safePut(put, 33, function () {
      var ua = typeof navigator.userAgent === 'string' ? navigator.userAgent.trim() : '';
      if (!ua) return { value: 'Vide ou masqué', state: 'absent' };
      var fam = detectUaFamily(ua);
      return { value: fam + ' · ' + ua, state: 'visible' };
    });

    // 34: Plateforme et famille du système
    safePut(put, 34, function () {
      var plat = typeof navigator.platform === 'string' ? navigator.platform.trim() : '';
      var chPlat =
        navigator.userAgentData && typeof navigator.userAgentData.platform === 'string'
          ? navigator.userAgentData.platform.trim()
          : '';
      var fam = detectOsFamily(chPlat || plat || navigator.userAgent);
      if (!plat && !chPlat) return { value: 'Non déclarée', state: 'absent' };
      return { value: fam || 'Déclarée', state: 'visible' };
    });

    // 35: Fournisseur et version
    safePut(put, 35, function () {
      var vendor = typeof navigator.vendor === 'string' ? navigator.vendor.trim() : '';
      var appVer = typeof navigator.appVersion === 'string' ? navigator.appVersion.trim() : '';
      if (!vendor && !appVer) return { value: 'Non exposés', state: 'absent' };
      var hasMinor = /\d+\.\d+\.\d+/.test(appVer);
      if (vendor && hasMinor) return { value: 'Fournisseur et version détaillés', state: 'visible' };
      if (vendor || hasMinor) return { value: 'Détails partiels lisibles', state: 'visible' };
      return { value: 'Générique / réduit', state: 'info' };
    });

    // 36: Marques et plateforme Client Hints
    safePut(put, 36, function () {
      var uad = navigator.userAgentData;
      if (!uad) return { value: 'API absente', state: 'absent' };
      var count = Array.isArray(uad.brands) ? uad.brands.length : 0;
      var mob = typeof uad.mobile === 'boolean' ? (uad.mobile ? 'oui' : 'non') : 'inconnu';
      var hasPlat = typeof uad.platform === 'string' && uad.platform.trim().length > 0;
      return {
        value: count + ' marque(s), plateforme : ' + (hasPlat ? 'oui' : 'non') + ', mobile : ' + mob,
        state: count > 0 || hasPlat ? 'visible' : 'info'
      };
    });

    // 37: Architecture et modèle
    await safePutAsync(put, 37, async function () {
      var uad = navigator.userAgentData;
      if (!uad || typeof uad.getHighEntropyValues !== 'function') {
        return { value: 'API absente', state: 'absent' };
      }
      var data = await uad.getHighEntropyValues(['architecture', 'bitness', 'model', 'platformVersion']);
      var cats = [];
      if (data && data.architecture) cats.push('architecture');
      if (data && data.bitness) cats.push('bits');
      if (data && data.model) cats.push('modèle');
      if (data && data.platformVersion) cats.push('version OS');
      if (cats.length === 0) return { value: 'Aucune catégorie détaillée', state: 'info' };
      return { value: 'Lisibles : ' + cats.join(', '), state: 'visible' };
    });

    // 38: Processeurs logiques
    safePut(put, 38, function () {
      var n = navigator.hardwareConcurrency;
      if (typeof n !== 'number' || !isFinite(n) || n <= 0) {
        return { value: 'API absente', state: 'absent' };
      }
      return { value: Math.round(n) + ' cœurs (plafonnement possible)', state: 'visible' };
    });

    // 39: Mémoire déclarée
    safePut(put, 39, function () {
      var m = navigator.deviceMemory;
      if (typeof m !== 'number' || !isFinite(m) || m <= 0) {
        return { value: 'API absente', state: 'absent' };
      }
      return { value: 'Classe ~' + m + ' Go (estimée)', state: 'visible' };
    });

    // 40: Lecteur PDF intégré
    safePut(put, 40, function () {
      if (typeof navigator.pdfViewerEnabled !== 'boolean') {
        return { value: 'API absente', state: 'absent' };
      }
      return { value: navigator.pdfViewerEnabled ? 'Déclaré actif' : 'Déclaré inactif', state: 'info' };
    });

    // 41: Types MIME et modules déclarés
    safePut(put, 41, function () {
      var hasP = navigator.plugins && typeof navigator.plugins.length === 'number';
      var hasM = navigator.mimeTypes && typeof navigator.mimeTypes.length === 'number';
      if (!hasP && !hasM) return { value: 'API absente', state: 'absent' };
      var p = hasP ? navigator.plugins.length : 0;
      var m = hasM ? navigator.mimeTypes.length : 0;
      return {
        value: p + ' module(s), ' + m + ' type(s) MIME',
        state: p > 0 || m > 0 ? 'visible' : 'info'
      };
    });

    // 42: Capacités HTML et CSS
    safePut(put, 42, function () {
      var total = 5;
      var ok = 0;
      var cssOk = typeof CSS !== 'undefined' && typeof CSS.supports === 'function';
      if (cssOk && CSS.supports('display', 'grid')) ok++;
      if (cssOk && CSS.supports('selector(:has(*))')) ok++;
      if (typeof WebAssembly === 'object') ok++;
      if (typeof OffscreenCanvas === 'function') ok++;
      if (typeof SharedArrayBuffer === 'function') ok++;
      return { value: ok + '/' + total + ' familles prises en charge', state: 'info' };
    });

    // 43: Workers
    await safePutAsync(put, 43, runWorkerCheck);

    // 44: État de connectivité
    safePut(put, 44, function () {
      if (typeof navigator.onLine !== 'boolean') {
        return { value: 'API absente', state: 'absent' };
      }
      return { value: navigator.onLine ? 'Déclaré en ligne' : 'Déclaré hors ligne', state: 'info' };
    });

    // 45: Qualité de réseau annoncée
    safePut(put, 45, function () {
      var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      if (!c) return { value: 'API absente', state: 'absent' };
      var parts = [];
      if (typeof c.effectiveType === 'string' && c.effectiveType) parts.push(c.effectiveType);
      if (typeof c.downlink === 'number' && isFinite(c.downlink)) parts.push('~' + c.downlink + ' Mb/s');
      if (typeof c.saveData === 'boolean') parts.push('éco : ' + (c.saveData ? 'oui' : 'non'));
      if (parts.length === 0) return { value: 'API présente, valeurs vides', state: 'info' };
      return { value: parts.join(', '), state: 'visible' };
    });

    // 46: Précision numérique
    safePut(put, 46, function () {
      if (typeof performance === 'undefined' || typeof performance.now !== 'function') {
        return { value: 'Horloge haute précision absente', state: 'absent' };
      }
      var minDelta = Infinity;
      var prev = performance.now();
      for (var i = 0; i < 64; i++) {
        var cur = performance.now();
        var d = cur - prev;
        if (d > 0 && d < minDelta) minDelta = d;
        prev = cur;
      }
      if (!isFinite(minDelta)) {
        return { value: 'Horloge atténuée (pas non mesuré)', state: 'info' };
      }
      if (minDelta < 0.1) {
        return { value: 'Horloge fine (< 0,1 ms)', state: 'visible' };
      }
      return { value: 'Horloge atténuée (~' + Number(minDelta.toFixed(2)) + ' ms)', state: 'info' };
    });

    // --- Langue et heure (IDs 47 à 53) ---

    // 47: Langue principale
    safePut(put, 47, function () {
      var lang = typeof navigator.language === 'string' ? navigator.language.trim() : '';
      if (!lang) return { value: 'Non déclarée', state: 'absent' };
      return { value: lang, state: 'visible' };
    });

    // 48: Ordre des langues
    safePut(put, 48, function () {
      var list = Array.isArray(navigator.languages) ? navigator.languages : null;
      if (!list || list.length === 0) return { value: 'Non déclarée', state: 'absent' };
      var head = list.slice(0, 4).join(', ');
      var suffix = list.length > 4 ? '…' : '';
      return { value: head + suffix + ' (' + list.length + ')', state: 'visible' };
    });

    // 49: Fuseau nommé
    safePut(put, 49, function () {
      if (typeof Intl === 'undefined' || typeof Intl.DateTimeFormat !== 'function') {
        return { value: 'API absente', state: 'absent' };
      }
      var tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (typeof tz !== 'string' || !tz.trim()) return { value: 'Non exposé', state: 'absent' };
      return { value: tz.trim(), state: 'visible' };
    });

    // 50: Décalage UTC
    safePut(put, 50, function () {
      var off = new Date().getTimezoneOffset();
      if (typeof off !== 'number' || !isFinite(off)) return { value: 'Indéterminé', state: 'unknown' };
      return { value: formatUtcOffset(off), state: 'visible' };
    });

    // 51: Heure d’été
    safePut(put, 51, function () {
      var jan = new Date(2025, 0, 1).getTimezoneOffset();
      var jul = new Date(2025, 6, 1).getTimezoneOffset();
      if (!isFinite(jan) || !isFinite(jul)) return { value: 'Indéterminée', state: 'unknown' };
      var diff = Math.abs(jan - jul);
      if (diff === 0) return { value: 'Aucune variation saisonnière', state: 'info' };
      return { value: 'Observée (écart ' + diff + ' min)', state: 'visible' };
    });

    // 52: Convention horaire
    safePut(put, 52, function () {
      if (typeof Intl === 'undefined' || typeof Intl.DateTimeFormat !== 'function') {
        return { value: 'API absente', state: 'absent' };
      }
      var opts = Intl.DateTimeFormat().resolvedOptions();
      if (opts && typeof opts.hourCycle === 'string' && opts.hourCycle) {
        var label = (opts.hourCycle === 'h11' || opts.hourCycle === 'h12') ? '12 heures' : '24 heures';
        return { value: label + ' (' + opts.hourCycle + ')', state: 'visible' };
      }
      if (opts && typeof opts.hour12 === 'boolean') {
        return { value: opts.hour12 ? '12 heures' : '24 heures', state: 'visible' };
      }
      return { value: 'Indéterminée', state: 'unknown' };
    });

    // 53: Calendrier et numération
    safePut(put, 53, function () {
      if (typeof Intl === 'undefined' || typeof Intl.DateTimeFormat !== 'function') {
        return { value: 'API absente', state: 'absent' };
      }
      var opts = Intl.DateTimeFormat().resolvedOptions();
      var cal = opts && opts.calendar ? String(opts.calendar) : '';
      var num = opts && opts.numberingSystem ? String(opts.numberingSystem) : '';
      if (!cal && !num) return { value: 'Non exposés', state: 'absent' };
      return { value: (cal || '—') + ' / ' + (num || '—'), state: 'visible' };
    });

    // --- Écran et préférences (IDs 56 à 69) ---

    // 56: Dimensions de l’écran
    safePut(put, 56, function () {
      if (typeof screen === 'undefined' || typeof screen.width !== 'number' || typeof screen.height !== 'number') {
        return { value: 'API absente', state: 'absent' };
      }
      return { value: screen.width + ' × ' + screen.height + ' px CSS', state: 'visible' };
    });

    // 57: Espace utilisable
    safePut(put, 57, function () {
      if (typeof screen === 'undefined' || typeof screen.availWidth !== 'number' || typeof screen.availHeight !== 'number') {
        return { value: 'API absente', state: 'absent' };
      }
      var same = screen.availWidth === screen.width && screen.availHeight === screen.height;
      return {
        value: screen.availWidth + ' × ' + screen.availHeight + ' px' + (same ? ' (identique)' : ' (réduit)'),
        state: 'visible'
      };
    });

    // 58: Dimensions de la fenêtre
    safePut(put, 58, function () {
      if (typeof window.innerWidth !== 'number' || typeof window.innerHeight !== 'number') {
        return { value: 'API absente', state: 'absent' };
      }
      var inner = window.innerWidth + '×' + window.innerHeight;
      var outer =
        typeof window.outerWidth === 'number' && typeof window.outerHeight === 'number'
          ? ', ext. ' + window.outerWidth + '×' + window.outerHeight
          : '';
      return { value: 'Int. ' + inner + outer, state: 'visible' };
    });

    // 59: Densité de pixels
    safePut(put, 59, function () {
      var dpr = window.devicePixelRatio;
      if (typeof dpr !== 'number' || !isFinite(dpr) || dpr <= 0) {
        return { value: 'API absente', state: 'absent' };
      }
      return { value: Number(dpr.toFixed(2)) + 'x (zoom inclus)', state: 'visible' };
    });

    // 60: Profondeur de couleur
    safePut(put, 60, function () {
      if (typeof screen === 'undefined' || typeof screen.colorDepth !== 'number') {
        return { value: 'API absente', state: 'absent' };
      }
      var pd = typeof screen.pixelDepth === 'number' ? screen.pixelDepth : screen.colorDepth;
      return { value: screen.colorDepth + ' bits (pixel : ' + pd + ' bits)', state: 'visible' };
    });

    // 61: Orientation
    safePut(put, 61, function () {
      if (typeof screen === 'undefined' || !screen.orientation) {
        return { value: 'API absente', state: 'absent' };
      }
      var t = String(screen.orientation.type || '');
      var label = t.indexOf('portrait') === 0 ? 'Portrait' : t.indexOf('landscape') === 0 ? 'Paysage' : (t || 'Inconnue');
      var angle = typeof screen.orientation.angle === 'number' ? ', ' + screen.orientation.angle + '°' : '';
      return { value: label + angle, state: 'visible' };
    });

    // 62: Plusieurs écrans
    safePut(put, 62, function () {
      if (typeof screen === 'undefined' || typeof screen.isExtended !== 'boolean') {
        return { value: 'Signal non exposé', state: 'absent' };
      }
      return {
        value: screen.isExtended ? 'Plusieurs écrans détectés' : 'Écran unique déclaré',
        state: 'visible'
      };
    });

    // 63: Points de contact
    safePut(put, 63, function () {
      var mtp = navigator.maxTouchPoints;
      if (typeof mtp !== 'number' || !isFinite(mtp) || mtp < 0) {
        return { value: 'API absente', state: 'absent' };
      }
      return { value: Math.round(mtp) + ' point(s) déclarés', state: 'visible' };
    });

    // 64: Pointeur et survol
    safePut(put, 64, function () {
      if (typeof window.matchMedia !== 'function') {
        return { value: 'API absente', state: 'absent' };
      }
      var ptr = mm('(pointer: fine)') ? 'fin' : mm('(pointer: coarse)') ? 'tactile' : mm('(pointer: none)') ? 'aucun' : 'inconnu';
      var hov = mm('(hover: hover)') ? 'survol actif' : mm('(hover: none)') ? 'sans survol' : 'survol inconnu';
      if (ptr === 'inconnu' && hov === 'survol inconnu') {
        return { value: 'Non exposé par CSS', state: 'unknown' };
      }
      return { value: 'Pointeur ' + ptr + ', ' + hov, state: 'visible' };
    });

    // 65: Gamme de couleurs
    safePut(put, 65, function () {
      if (typeof window.matchMedia !== 'function') {
        return { value: 'API absente', state: 'absent' };
      }
      var gamut = mm('(color-gamut: rec2020)') ? 'Rec.2020' : mm('(color-gamut: p3)') ? 'P3' : mm('(color-gamut: srgb)') ? 'sRGB' : 'inconnue';
      var dyn = mm('(dynamic-range: high)') ? 'HDR' : mm('(dynamic-range: standard)') ? 'standard' : 'inconnue';
      if (gamut === 'inconnue' && dyn === 'inconnue') {
        return { value: 'Non exposée', state: 'unknown' };
      }
      return { value: 'Gamme ' + gamut + ', plage ' + dyn, state: 'visible' };
    });

    // 66: Thème clair ou sombre
    safePut(put, 66, function () {
      if (typeof window.matchMedia !== 'function') {
        return { value: 'API absente', state: 'absent' };
      }
      if (mm('(prefers-color-scheme: dark)')) return { value: 'Sombre préféré', state: 'visible' };
      if (mm('(prefers-color-scheme: light)')) return { value: 'Clair préféré', state: 'visible' };
      return { value: 'Aucune préférence', state: 'info' };
    });

    // 67: Animations réduites
    safePut(put, 67, function () {
      if (typeof window.matchMedia !== 'function') {
        return { value: 'API absente', state: 'absent' };
      }
      if (mm('(prefers-reduced-motion: reduce)')) return { value: 'Réduction demandée', state: 'visible' };
      if (mm('(prefers-reduced-motion: no-preference)')) return { value: 'Standard', state: 'info' };
      return { value: 'Non pris en charge', state: 'unknown' };
    });

    // 68: Contraste et couleurs forcées
    safePut(put, 68, function () {
      if (typeof window.matchMedia !== 'function') {
        return { value: 'API absente', state: 'absent' };
      }
      var contrast = mm('(prefers-contrast: more)')
        ? 'élevé'
        : mm('(prefers-contrast: less)')
          ? 'réduit'
          : mm('(prefers-contrast: custom)')
            ? 'personnalisé'
            : mm('(prefers-contrast: no-preference)')
              ? 'standard'
              : 'non géré';
      var forced = mm('(forced-colors: active)')
        ? 'oui'
        : mm('(forced-colors: none)')
          ? 'non'
          : 'non géré';
      if (contrast === 'non géré' && forced === 'non géré') {
        return { value: 'Options non prises en charge', state: 'unknown' };
      }
      var exposed = (contrast !== 'standard' && contrast !== 'non géré') || forced === 'oui';
      return {
        value: 'Contraste ' + contrast + ', couleurs forcées : ' + forced,
        state: exposed ? 'visible' : 'info'
      };
    });

    // 69: Transparence et économie de données
    safePut(put, 69, function () {
      if (typeof window.matchMedia !== 'function') {
        return { value: 'API absente', state: 'absent' };
      }
      var transp = mm('(prefers-reduced-transparency: reduce)')
        ? 'réduite'
        : mm('(prefers-reduced-transparency: no-preference)')
          ? 'standard'
          : 'non gérée';
      var data = mm('(prefers-reduced-data: reduce)')
        ? 'active'
        : mm('(prefers-reduced-data: no-preference)')
          ? 'standard'
          : 'non gérée';
      if (transp === 'non gérée' && data === 'non gérée') {
        return { value: 'Non pris en charge', state: 'unknown' };
      }
      var exposed = transp === 'réduite' || data === 'active';
      return {
        value: 'Transparence ' + transp + ', éco données : ' + data,
        state: exposed ? 'visible' : 'info'
      };
    });
  };
})();
