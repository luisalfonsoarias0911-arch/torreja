/* =========================================================
   Roble & Co. — utilidades compartidas
   ========================================================= */
window.M = window.M || {};

(function (M) {
  'use strict';

  /* ---------- DOM ---------- */
  M.$ = (sel, root) => (root || document).querySelector(sel);
  M.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  M.byId = (id) => document.getElementById(id);

  M.esc = function (value) {
    return String(value === undefined || value === null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  M.attr = function (value) {
    return M.esc(value);
  };

  /* ---------- formato ---------- */
  M.currency = function () {
    return (M.db && M.db.config && M.db.config.moneda) || 'MXN';
  };

  M.money = function (n, opts) {
    var value = Number(n) || 0;
    var o = opts || {};
    try {
      return new Intl.NumberFormat('es-MX', {
        style: 'currency',
        currency: M.currency(),
        minimumFractionDigits: o.decimals === 0 ? 0 : 2,
        maximumFractionDigits: o.decimals === 0 ? 0 : 2
      }).format(value);
    } catch (e) {
      return '$' + value.toFixed(2);
    }
  };

  M.compactMoney = function (n) {
    var value = Number(n) || 0;
    if (Math.abs(value) >= 1000000) return '$' + (value / 1000000).toFixed(1).replace('.0', '') + 'M';
    if (Math.abs(value) >= 1000) return '$' + (value / 1000).toFixed(1).replace('.0', '') + 'k';
    return '$' + Math.round(value);
  };

  M.num = function (n) {
    return new Intl.NumberFormat('es-MX').format(Number(n) || 0);
  };

  M.pct = function (n, decimals) {
    var d = decimals === undefined ? 1 : decimals;
    return (Number(n) || 0).toFixed(d).replace(/\.0$/, '') + '%';
  };

  M.uid = function (prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  };

  M.pad = function (n, size) {
    var s = String(n);
    while (s.length < (size || 2)) s = '0' + s;
    return s;
  };

  /* ---------- fechas ---------- */
  M.toDate = function (value) {
    if (value instanceof Date) return value;
    if (!value) return new Date();
    var d = new Date(value);
    return isNaN(d.getTime()) ? new Date() : d;
  };

  M.startOfDay = function (value) {
    var d = M.toDate(value);
    d.setHours(0, 0, 0, 0);
    return d;
  };

  M.addDays = function (value, days) {
    var d = new Date(M.toDate(value).getTime());
    d.setDate(d.getDate() + days);
    return d;
  };

  M.isoDate = function (value) {
    var d = M.toDate(value);
    return d.getFullYear() + '-' + M.pad(d.getMonth() + 1) + '-' + M.pad(d.getDate());
  };

  M.fmtDate = function (value, style) {
    var d = M.toDate(value);
    if (style === 'short') {
      return d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short' });
    }
    if (style === 'long') {
      return d.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    }
    return d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  M.fmtDateTime = function (value) {
    var d = M.toDate(value);
    return M.fmtDate(d, 'short') + ' · ' + d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  };

  M.fmtTime = function (value) {
    return M.toDate(value).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  };

  M.relativeDay = function (value) {
    var d = M.startOfDay(value);
    var today = M.startOfDay(new Date());
    var diff = Math.round((today - d) / 86400000);
    if (diff === 0) return 'Hoy';
    if (diff === 1) return 'Ayer';
    if (diff > 1 && diff < 7) return 'Hace ' + diff + ' días';
    return M.fmtDate(d);
  };

  /* ---------- números / colecciones ---------- */
  M.sum = function (arr, fn) {
    return (arr || []).reduce(function (acc, item) {
      var v = fn ? fn(item) : item;
      return acc + (Number(v) || 0);
    }, 0);
  };

  M.groupBy = function (arr, fn) {
    return (arr || []).reduce(function (acc, item) {
      var key = fn(item);
      (acc[key] = acc[key] || []).push(item);
      return acc;
    }, {});
  };

  M.clamp = function (n, min, max) {
    return Math.max(min, Math.min(max, n));
  };

  M.normalize = function (str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  };

  M.debounce = function (fn, wait) {
    var t;
    return function () {
      var args = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, args); }, wait || 180);
    };
  };

  /* ---------- iconos ---------- */
  var ICONS = {
    panel: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    cart: '<circle cx="9" cy="20" r="1.6"/><circle cx="18" cy="20" r="1.6"/><path d="M2 3h3l2.6 12.4a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 2-1.6L21 7H6"/>',
    box: '<path d="M21 8.5v7a2 2 0 0 1-1 1.7l-7 4a2 2 0 0 1-2 0l-7-4a2 2 0 0 1-1-1.7v-7a2 2 0 0 1 1-1.7l7-4a2 2 0 0 1 2 0l7 4a2 2 0 0 1 1 1.7Z"/><path d="m3.3 7.5 8.7 5 8.7-5M12 21.5v-9"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13A4 4 0 0 1 16 11"/>',
    movements: '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
    chart: '<path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 5-6"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    printer: '<path d="M6 9V3h12v6"/><rect x="6" y="14" width="12" height="7" rx="1"/><path d="M6 18H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
    alert: '<path d="M10.3 3.6 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.6a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M2 10h20"/>',
    cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.4"/><path d="M6 9v6M18 9v6"/>',
    transfer: '<path d="M4 7h13l-3-3M20 17H7l3 3"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8Z"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 11h18"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    trendUp: '<path d="M7 17 17 7M8 7h9v9"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    chevronLeft: '<path d="m15 18-6-6 6-6"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    store: '<path d="M3 9 4.5 4h15L21 9"/><path d="M4 9v11h16V9"/><path d="M9 20v-6h6v6"/>',
    truck: '<path d="M1 4h14v12H1z"/><path d="M15 8h4l3 3v5h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
    ticket: '<path d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4Z"/><path d="M13 6v2M13 11v2M13 16v2"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/>',
    archive: '<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v12h14V8M10 12h4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7 12.8 12.8 0 0 0 .7 2.8 2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5 12.8 12.8 0 0 0 2.8.7 2 2 0 0 1 1.7 2.1Z"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 7 10 6 10-6"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    dollar: '<path d="M12 2v20M17 5.5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
    sparkle: '<path d="M12 3v3M12 18v3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M3 12h3M18 12h3M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    backspace: '<path d="M20 5H9l-7 7 7 7h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Z"/><path d="m18 9-6 6M12 9l6 6"/>'
  };

  M.icon = function (name, size) {
    var s = size || 20;
    var body = ICONS[name] || ICONS.box;
    return '<svg class="ico" viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  };

  /* ---------- toasts ---------- */
  M.toast = function (message, type, title) {
    var root = M.byId('toast-root');
    if (!root) return;
    var el = document.createElement('div');
    el.className = 'toast toast-' + (type || 'success');
    var ico = type === 'error' ? 'alert' : type === 'warning' ? 'alert' : type === 'info' ? 'sparkle' : 'check';
    el.innerHTML =
      '<span class="toast-ico">' + M.icon(ico, 18) + '</span>' +
      '<span class="toast-body">' + (title ? '<strong>' + M.esc(title) + '</strong>' : '') +
      '<span>' + M.esc(message) + '</span></span>' +
      '<button class="toast-close" aria-label="Cerrar">' + M.icon('x', 15) + '</button>';
    root.appendChild(el);
    var timer = setTimeout(close, 3800);
    function close() {
      clearTimeout(timer);
      el.classList.add('out');
      setTimeout(function () { el.remove(); }, 220);
    }
    el.querySelector('.toast-close').addEventListener('click', close);
  };

  /* ---------- modal ---------- */
  M.modal = function (opts) {
    var root = M.byId('modal-root');
    var overlay = document.createElement('div');
    overlay.className = 'overlay';
    var size = opts.size || 'md';
    overlay.innerHTML =
      '<div class="modal modal-' + size + '" role="dialog" aria-modal="true" aria-label="' + M.esc(opts.title || 'Ventana') + '">' +
        '<div class="modal-head">' +
          '<div><h2>' + M.esc(opts.title || '') + '</h2>' + (opts.subtitle ? '<p>' + M.esc(opts.subtitle) + '</p>' : '') + '</div>' +
          '<button class="icon-btn modal-x" aria-label="Cerrar">' + M.icon('x', 18) + '</button>' +
        '</div>' +
        '<div class="modal-body">' + (opts.body || '') + '</div>' +
        (opts.footer ? '<div class="modal-foot">' + opts.footer + '</div>' : '') +
      '</div>';
    root.appendChild(overlay);
    requestAnimationFrame(function () { overlay.classList.add('in'); });

    function close() {
      overlay.classList.remove('in');
      document.removeEventListener('keydown', onKey);
      setTimeout(function () { overlay.remove(); }, 180);
      if (opts.onClose) opts.onClose();
    }
    function onKey(e) {
      if (e.key === 'Escape') close();
    }
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('mousedown', function (e) {
      if (e.target === overlay) close();
    });
    overlay.querySelector('.modal-x').addEventListener('click', close);
    var instance = { el: overlay, close: close, body: overlay.querySelector('.modal-body') };
    if (opts.onMount) opts.onMount(instance);
    return instance;
  };

  M.confirm = function (opts) {
    return new Promise(function (resolve) {
      var settled = false;
      M.modal({
        title: opts.title || '¿Confirmar acción?',
        subtitle: opts.subtitle,
        size: 'sm',
        body: '<p class="confirm-text">' + M.esc(opts.message || '') + '</p>' +
          (opts.detail ? '<div class="confirm-detail">' + M.esc(opts.detail) + '</div>' : ''),
        footer: '<button class="btn btn-soft" data-x="cancel">' + (opts.cancelText || 'Cancelar') + '</button>' +
                '<button class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" data-x="ok">' + (opts.confirmText || 'Confirmar') + '</button>',
        onMount: function (m) {
          m.el.querySelector('[data-x="cancel"]').addEventListener('click', function () {
            settled = true;
            m.close();
            resolve(false);
          });
          m.el.querySelector('[data-x="ok"]').addEventListener('click', function () {
            settled = true;
            m.close();
            resolve(true);
          });
        },
        onClose: function () {
          if (!settled) {
            settled = true;
            resolve(false);
          }
        }
      });
    });
  };

  /* ---------- formularios ---------- */
  M.formData = function (form) {
    var data = {};
    Array.from(form.elements).forEach(function (field) {
      if (!field.name) return;
      if (field.type === 'checkbox') data[field.name] = field.checked;
      else if (field.type === 'number') data[field.name] = field.value === '' ? '' : Number(field.value);
      else data[field.name] = field.value.trim();
    });
    return data;
  };

  /* ---------- archivos ---------- */
  M.download = function (filename, content, mime) {
    var blob = new Blob([content], { type: (mime || 'text/plain') + ';charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(url);
      a.remove();
    }, 400);
  };

  M.csvValue = function (value) {
    var str = String(value === undefined || value === null ? '' : value);
    if (/[",\n;]/.test(str)) return '"' + str.replace(/"/g, '""') + '"';
    return str;
  };

  M.toCSV = function (rows) {
    return rows.map(function (row) { return row.map(M.csvValue).join(','); }).join('\r\n');
  };

  /* Optimiza la foto en el navegador antes de subirla: máximo 1400 px y JPEG. */
  M.comprimirImagen = function (file, maxLado, calidad) {
    return new Promise(function (resolve, reject) {
      var nombreArchivo = String(file && file.name || '');
      var tipoValido = file && (/^image\/(jpeg|png|webp)$/i.test(file.type) ||
        (!file.type && /\.(jpe?g|png|webp)$/i.test(nombreArchivo)));
      if (!file || !tipoValido) {
        reject(new Error('Elige una imagen JPG, PNG o WebP.'));
        return;
      }
      if (file.size > 20 * 1024 * 1024) {
        reject(new Error('La imagen original supera 20 MB.'));
        return;
      }
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('No se pudo leer la imagen.')); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('El archivo no es una imagen válida.')); };
        img.onload = function () {
          var max = maxLado || 1400;
          var w = img.naturalWidth || img.width;
          var h = img.naturalHeight || img.height;
          var escala = Math.min(1, max / Math.max(w, h));
          var canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(w * escala));
          canvas.height = Math.max(1, Math.round(h * escala));
          var ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('El navegador no pudo procesar la imagen.'));
            return;
          }
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          try {
            resolve(canvas.toDataURL('image/jpeg', calidad || 0.85));
          } catch (e) {
            reject(new Error('No se pudo optimizar la imagen.'));
          }
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
  };

  /* ---------- colores por categoría ---------- */
  var PALETTE = [
    { bg: '#efe1d3', ink: '#6b4326' },
    { bg: '#e8e3d5', ink: '#5b5a36' },
    { bg: '#e4e7e1', ink: '#3f5a49' },
    { bg: '#f0dfd9', ink: '#8a4234' },
    { bg: '#e5e2ec', ink: '#544a70' },
    { bg: '#efe7cf', ink: '#7a5f24' },
    { bg: '#e2e7ec', ink: '#39566b' },
    { bg: '#eee1e6', ink: '#744354' }
  ];

  M.tone = function (key) {
    var str = String(key || '');
    var hash = 0;
    for (var i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) % 9999;
    return PALETTE[hash % PALETTE.length];
  };

  M.initials = function (name) {
    var parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  };

  M.productThumb = function (producto, size) {
    var p = producto || {};
    var t = M.tone(p.categoria);
    var clases = 'thumb' + (size ? ' ' + size : '') + (p.imagen ? ' has-img' : '');
    var contenido = p.imagen
      ? '<img src="' + M.esc(M.api.assetUrl(p.imagen)) + '" alt="" loading="lazy">'
      : M.esc(M.initials(p.nombre));
    return '<span class="' + clases + '" style="--tone-bg:' + t.bg + ';--tone-ink:' + t.ink + '">' +
      contenido + '</span>';
  };

  M.chipBadge = function (text, tone) {
    var t = tone || M.tone(text);
    return '<span class="chip" style="background:' + t.bg + ';color:' + t.ink + '">' + M.esc(text) + '</span>';
  };

  /* ---------- búsqueda ---------- */
  M.match = function (haystack, needle) {
    if (!needle) return true;
    return M.normalize(haystack).indexOf(M.normalize(needle)) !== -1;
  };

  /* ---------- estado de stock ---------- */
  M.stockStatus = function (producto) {
    var stock = Number(producto.stock) || 0;
    var min = Number(producto.minimo) || 0;
    if (stock <= 0) return { key: 'out', label: 'Agotado', className: 'badge-out' };
    if (stock <= min) return { key: 'low', label: 'Stock bajo', className: 'badge-low' };
    if (stock <= min * 2) return { key: 'watch', label: 'Por revisar', className: 'badge-watch' };
    return { key: 'ok', label: 'Disponible', className: 'badge-ok' };
  };

  /* ---------- ticket / impresión ---------- */
  M.ticketHTML = function (venta, forPrint) {
    var cfg = M.db.config;
    var rows = venta.items.map(function (it) {
      return '<tr><td class="qty">' + it.cantidad + '×</td><td class="name">' + M.esc(it.nombre) +
        '<span>' + M.money(it.precio) + ' c/u</span></td><td class="amount">' + M.money(it.precio * it.cantidad) + '</td></tr>';
    }).join('');
    var desc = venta.descuento > 0
      ? '<div class="line"><span>Descuento</span><span>−' + M.money(venta.descuento) + '</span></div>' : '';
    return '' +
      '<div class="ticket-doc' + (forPrint ? ' ticket-print' : '') + '">' +
        '<div class="t-head">' +
          '<div class="t-mark">R&amp;</div>' +
          '<h1>' + M.esc(cfg.tienda) + '</h1>' +
          '<p class="t-slogan">' + M.esc(cfg.slogan || '') + '</p>' +
          '<p>' + M.esc(cfg.direccion || '') + (cfg.ciudad ? ', ' + M.esc(cfg.ciudad) : '') + '</p>' +
          '<p>' + M.esc(cfg.telefono || '') + (cfg.rfc ? ' · RFC ' + M.esc(cfg.rfc) : '') + '</p>' +
        '</div>' +
        '<div class="t-meta">' +
          '<div><span>Folio</span><strong>' + M.esc(venta.folio) + '</strong></div>' +
          '<div><span>Fecha</span><strong>' + M.fmtDateTime(venta.fecha) + '</strong></div>' +
          '<div><span>Cliente</span><strong>' + M.esc(venta.clienteNombre || 'Público general') + '</strong></div>' +
          '<div><span>Pago</span><strong>' + M.esc(venta.metodo) + '</strong></div>' +
        '</div>' +
        '<table class="t-items"><thead><tr><th></th><th>Producto</th><th>Importe</th></tr></thead><tbody>' + rows + '</tbody></table>' +
        '<div class="t-totals">' +
          '<div class="line"><span>Subtotal</span><span>' + M.money(venta.subtotal) + '</span></div>' +
          desc +
          '<div class="line muted"><span>IVA incluido (' + M.esc(String(M.db.config.iva)) + '%)</span><span>' + M.money(venta.iva) + '</span></div>' +
          '<div class="line total"><span>Total</span><span>' + M.money(venta.total) + '</span></div>' +
          (venta.efectivoRecibido ? '<div class="line"><span>Recibido</span><span>' + M.money(venta.efectivoRecibido) + '</span></div><div class="line"><span>Cambio</span><span>' + M.money(venta.cambio) + '</span></div>' : '') +
        '</div>' +
        '<div class="t-foot">' +
          '<p>' + M.esc(cfg.ticketMensaje || 'Gracias por su compra.') + '</p>' +
          '<p class="t-small">Ticket no fiscal · Documento informativo</p>' +
        '</div>' +
      '</div>';
  };

  M.ticketDocument = function (venta) {
    var css = '' +
      '*{box-sizing:border-box}body{font-family:"Inter",system-ui,Segoe UI,sans-serif;color:#24201c;margin:0;padding:24px;background:#fff}' +
      '.ticket-doc{max-width:360px;margin:0 auto;font-size:12px}' +
      '.t-head{text-align:center;border-bottom:1px dashed #c9bdae;padding-bottom:14px;margin-bottom:14px}' +
      '.t-mark{width:38px;height:38px;border:1.5px solid #24201c;border-radius:10px;display:grid;place-items:center;margin:0 auto 8px;font-family:Georgia,serif;font-weight:700}' +
      '.t-head h1{font-family:Georgia,serif;font-size:20px;margin:0 0 2px;letter-spacing:-.01em}' +
      '.t-head p{margin:2px 0;color:#6f665c;font-size:11px}' +
      '.t-slogan{font-style:italic;font-family:Georgia,serif}' +
      '.t-meta{display:grid;grid-template-columns:1fr 1fr;gap:6px 10px;margin-bottom:14px}' +
      '.t-meta div{display:flex;flex-direction:column;gap:1px}' +
      '.t-meta span{text-transform:uppercase;font-size:9px;letter-spacing:.08em;color:#8a7f72}' +
      '.t-meta strong{font-size:11px;font-weight:600}' +
      '.t-items{width:100%;border-collapse:collapse;margin-bottom:10px}' +
      '.t-items th{font-size:9px;text-transform:uppercase;letter-spacing:.08em;color:#8a7f72;text-align:left;border-bottom:1px solid #e5dcd0;padding:4px 0}' +
      '.t-items th:last-child,.t-items td:last-child{text-align:right}' +
      '.t-items td{padding:6px 0;border-bottom:1px solid #f1ebe2;vertical-align:top;font-size:11px}' +
      '.t-items td.qty{width:24px;color:#6f665c}' +
      '.t-items td.name span{display:block;color:#928779;font-size:10px}' +
      '.t-totals{border-top:1px dashed #c9bdae;padding-top:8px;margin-top:4px}' +
      '.line{display:flex;justify-content:space-between;padding:2px 0;font-size:11px}' +
      '.line.muted{color:#8a7f72;font-size:10px}' +
      '.line.total{font-size:16px;font-weight:700;border-top:1px solid #e5dcd0;margin-top:6px;padding-top:8px}' +
      '.t-foot{text-align:center;border-top:1px dashed #c9bdae;margin-top:16px;padding-top:12px;color:#6f665c}' +
      '.t-foot p{margin:3px 0;font-size:11px}' +
      '.t-small{font-size:9px!important;color:#a2988a}' +
      '@media print{body{padding:0}.ticket-doc{max-width:none}}';
    return '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>' + M.esc(venta.folio) + '</title><style>' + css + '</style></head><body>' + M.ticketHTML(venta, true) + '</body></html>';
  };

  M.printTicket = function (venta) {
    var doc = M.ticketDocument(venta);
    if (window.AndroidBridge && typeof window.AndroidBridge.printTicket === 'function') {
      try {
        window.AndroidBridge.printTicket(doc);
        return;
      } catch (e) {}
    }
    var win = window.open('', '_blank', 'width=460,height=680');
    if (!win) {
      M.toast('Permite las ventanas emergentes para imprimir el ticket.', 'warning');
      return;
    }
    win.document.open();
    win.document.write(doc);
    win.document.close();
    win.focus();
    setTimeout(function () { try { win.print(); } catch (e) {} }, 350);
  };

  M.escapeRegExp = function (s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  };

})(window.M);
