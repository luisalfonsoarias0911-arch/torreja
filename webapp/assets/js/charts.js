/* =========================================================
   Roble & Co. — gráficas SVG sin dependencias
   ========================================================= */
(function (M) {
  'use strict';

  var COLORS = ['#6d4a33', '#b9613c', '#3f7a5c', '#a97b28', '#6c5b7b', '#39566b', '#8a6247', '#a3453c'];

  function uid(prefix) {
    return prefix + '_' + Math.random().toString(36).slice(2, 9);
  }

  function niceMax(value) {
    if (!value || value <= 0) return 100;
    var exp = Math.floor(Math.log10(value));
    var base = Math.pow(10, exp);
    var norm = value / base;
    var step = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
    return step * base;
  }

  function compactAxis(n) {
    if (Math.abs(n) >= 1000000) return '$' + (n / 1000000).toFixed(n % 1000000 === 0 ? 0 : 1) + 'M';
    if (Math.abs(n) >= 1000) return '$' + (n / 1000).toFixed(n % 1000 === 0 ? 0 : 1).replace('.0', '') + 'k';
    return '$' + Math.round(n);
  }

  function emptyChart(height) {
    return '<div class="chart-empty" style="height:' + (height || 200) + 'px">' +
      M.icon('chart', 26) + '<p>Sin datos para mostrar todavía</p></div>';
  }

  /* ---------- área / línea ---------- */
  M.areaChart = function (opts) {
    var labels = opts.labels || [];
    var values = (opts.values || []).map(Number);
    var height = opts.height || 210;
    var color = opts.color || '#6d4a33';
    var formatter = opts.formatter || compactAxis;
    if (!values.length) return emptyChart(height);
    if (values.length === 1) { values = [values[0], values[0]]; labels = [labels[0], '']; }

    var W = 760, H = height;
    var pad = { t: 16, r: 10, b: 28, l: 52 };
    var iw = W - pad.l - pad.r;
    var ih = H - pad.t - pad.b;
    var max = niceMax(Math.max.apply(null, values) * 1.08);
    var n = values.length;
    var stepX = n > 1 ? iw / (n - 1) : iw;

    var pts = values.map(function (v, i) {
      return {
        x: pad.l + stepX * i,
        y: pad.t + ih - (v / max) * ih
      };
    });

    var line = '';
    pts.forEach(function (p, i) {
      line += (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ',' + p.y.toFixed(1);
    });
    var area = line + ' L' + pts[pts.length - 1].x.toFixed(1) + ',' + (pad.t + ih) + ' L' + pts[0].x.toFixed(1) + ',' + (pad.t + ih) + ' Z';

    var grid = '';
    for (var g = 0; g <= 4; g++) {
      var gy = pad.t + (ih / 4) * g;
      var val = max - (max / 4) * g;
      grid += '<line x1="' + pad.l + '" y1="' + gy + '" x2="' + (W - pad.r) + '" y2="' + gy + '" stroke="' + (g === 4 ? '#ded4c6' : '#efe8dd') + '" stroke-width="1"/>' +
        '<text x="' + (pad.l - 10) + '" y="' + (gy + 4) + '" text-anchor="end" class="axis-text">' + formatter(val) + '</text>';
    }

    var xLabels = '';
    var every = Math.max(1, Math.ceil(n / 7));
    var shown = [];
    labels.forEach(function (label, i) { if (i % every === 0) shown.push(i); });
    if (shown[shown.length - 1] !== n - 1) {
      if (shown.length && (n - 1 - shown[shown.length - 1]) < every * 0.6) shown.pop();
      shown.push(n - 1);
    }
    shown.forEach(function (i) {
      var anchor = i === n - 1 ? 'end' : i === 0 ? 'start' : 'middle';
      xLabels += '<text x="' + (pad.l + stepX * i) + '" y="' + (H - 8) + '" text-anchor="' + anchor + '" class="axis-text">' + M.esc(labels[i]) + '</text>';
    });

    var dots = '';
    pts.forEach(function (p, i) {
      dots += '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="9" fill="transparent">' +
        '<title>' + M.esc((labels[i] || '') + ': ' + formatter(values[i])) + '</title></circle>';
      dots += '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="2.6" fill="' + color + '" class="chart-dot" opacity="' + (i === n - 1 ? 1 : 0) + '"/>';
    });

    var gid = uid('grad');
    return '<div class="chart-box"><svg viewBox="0 0 ' + W + ' ' + H + '" class="chart-svg" role="img" aria-label="Gráfica de ingresos">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0%" stop-color="' + color + '" stop-opacity="0.22"/>' +
        '<stop offset="100%" stop-color="' + color + '" stop-opacity="0.01"/>' +
      '</linearGradient></defs>' +
      grid + '<path d="' + area + '" fill="url(#' + gid + ')"/>' +
      '<path d="' + line + '" fill="none" stroke="' + color + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="' + pts[pts.length - 1].x + '" cy="' + pts[pts.length - 1].y + '" r="5" fill="#fffdf9" stroke="' + color + '" stroke-width="2.4"/>' +
      dots + xLabels + '</svg></div>';
  };

  /* ---------- barras ---------- */
  M.barChart = function (opts) {
    var labels = opts.labels || [];
    var values = (opts.values || []).map(Number);
    var height = opts.height || 210;
    var color = opts.color || '#6d4a33';
    var formatter = opts.formatter || compactAxis;
    if (!values.length) return emptyChart(height);

    var W = 760, H = height;
    var pad = { t: 16, r: 10, b: 30, l: 52 };
    var iw = W - pad.l - pad.r;
    var ih = H - pad.t - pad.b;
    var max = niceMax(Math.max.apply(null, values) || 1);
    var n = values.length;
    var slot = iw / n;
    var barW = Math.min(38, Math.max(6, slot * 0.56));

    var grid = '';
    for (var g = 0; g <= 4; g++) {
      var gy = pad.t + (ih / 4) * g;
      grid += '<line x1="' + pad.l + '" y1="' + gy + '" x2="' + (W - pad.r) + '" y2="' + gy + '" stroke="' + (g === 4 ? '#ded4c6' : '#efe8dd') + '" stroke-width="1"/>' +
        '<text x="' + (pad.l - 10) + '" y="' + (gy + 4) + '" text-anchor="end" class="axis-text">' + formatter(max - (max / 4) * g) + '</text>';
    }

    var bars = '';
    values.forEach(function (v, i) {
      var h = Math.max(v > 0 ? 2 : 0, (v / max) * ih);
      var x = pad.l + slot * i + (slot - barW) / 2;
      var y = pad.t + ih - h;
      bars += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="' + Math.min(4, barW / 2) + '" fill="' + color + '" opacity="0.86">' +
        '<title>' + M.esc((labels[i] || '') + ': ' + formatter(v)) + '</title></rect>';
    });

    var xLabels = '';
    var every = Math.max(1, Math.ceil(n / 8));
    var shown = [];
    labels.forEach(function (label, i) { if (i % every === 0) shown.push(i); });
    if (shown[shown.length - 1] !== n - 1) {
      if (shown.length && (n - 1 - shown[shown.length - 1]) < every * 0.6) shown.pop();
      shown.push(n - 1);
    }
    shown.forEach(function (i) {
      var anchor = i === n - 1 ? 'end' : i === 0 ? 'start' : 'middle';
      xLabels += '<text x="' + (pad.l + slot * i + slot / 2) + '" y="' + (H - 9) + '" text-anchor="' + anchor + '" class="axis-text">' + M.esc(labels[i]) + '</text>';
    });

    return '<div class="chart-box"><svg viewBox="0 0 ' + W + ' ' + H + '" class="chart-svg" role="img" aria-label="Gráfica de barras">' +
      grid + bars + xLabels + '</svg></div>';
  };

  /* ---------- dona ---------- */
  M.donut = function (opts) {
    var items = (opts.items || []).filter(function (i) { return Number(i.value) > 0; });
    var size = opts.size || 180;
    var thickness = opts.thickness || 20;
    var total = M.sum(items, function (i) { return i.value; });
    if (!total) return emptyChart(size);
    var r = (size - thickness) / 2 - 4;
    var c = 2 * Math.PI * r;
    var cx = size / 2, cy = size / 2;
    var offset = 0;
    var arcs = '';
    items.forEach(function (item, i) {
      var frac = Number(item.value) / total;
      var len = frac * c;
      var color = item.color || COLORS[i % COLORS.length];
      arcs += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="' + thickness + '" ' +
        'stroke-dasharray="' + Math.max(0, len - 2) + ' ' + (c - len + 2) + '" stroke-dashoffset="' + (-offset) + '" stroke-linecap="round" transform="rotate(-90 ' + cx + ' ' + cy + ')">' +
        '<title>' + M.esc(item.label + ': ' + (opts.formatter ? opts.formatter(item.value) : M.num(item.value))) + '</title></circle>';
      offset += len;
    });
    return '<div class="donut-box" style="width:' + size + 'px;height:' + size + 'px">' +
      '<svg viewBox="0 0 ' + size + ' ' + size + '" class="donut-svg">' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="#f0e9df" stroke-width="' + thickness + '"/>' + arcs +
      '</svg>' +
      '<div class="donut-center"><strong>' + M.esc(opts.centerValue || '') + '</strong><span>' + M.esc(opts.centerLabel || '') + '</span></div>' +
    '</div>';
  };

  M.chartColors = COLORS;

  /* ---------- leyenda ---------- */
  M.legend = function (items) {
    return '<ul class="legend">' + items.map(function (item, i) {
      return '<li><span class="legend-dot" style="background:' + (item.color || COLORS[i % COLORS.length]) + '"></span>' +
        '<span class="legend-label">' + M.esc(item.label) + '</span>' +
        '<span class="legend-value">' + (item.value || '') + '</span></li>';
    }).join('') + '</ul>';
  };

})(window.M);
