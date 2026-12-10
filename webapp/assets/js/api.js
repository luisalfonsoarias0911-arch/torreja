/* =========================================================
   Roble & Co. — cliente de la API PostgreSQL
   ========================================================= */
(function (M) {
  'use strict';

  var TOKEN_KEY = 'robleco_token_v1';

  function base() {
    return (window.ROBLECO_CONFIG && window.ROBLECO_CONFIG.apiBase) || '/api';
  }

  function getToken() {
    try { return sessionStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; }
  }

  function setToken(token) {
    try {
      if (token) sessionStorage.setItem(TOKEN_KEY, token);
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch (e) {}
  }

  function hasToken() {
    return !!getToken();
  }

  function request(path, options) {
    var opts = options || {};
    var headers = { Accept: 'application/json' };
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    var token = getToken();
    if (token) headers.Authorization = 'Bearer ' + token;

    return fetch(base() + path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      cache: 'no-store'
    }).then(function (res) {
      return res.text().then(function (raw) {
        var data = null;
        try { data = raw ? JSON.parse(raw) : null; } catch (e) {}
        if (!res.ok) {
          var err = new Error((data && data.error) || ('Error ' + res.status));
          err.status = res.status;
          err.data = data;
          throw err;
        }
        return data;
      });
    }).catch(function (err) {
      if (!err.status) {
        err.message = 'No se pudo conectar con PostgreSQL. Verifica que el servidor esté encendido y en la misma red.';
      }
      throw err;
    });
  }

  M.api = {
    base: base,
    hasToken: hasToken,
    clearToken: function () { setToken(''); },

    assetUrl: function (value) {
      var ruta = String(value || '');
      if (!ruta) return '';
      if (/^(https?:|data:|blob:)/i.test(ruta)) return ruta;
      var origin = base().replace(/\/api\/?$/i, '');
      return origin + (ruta.charAt(0) === '/' ? ruta : '/' + ruta);
    },

    health: function () {
      return request('/health');
    },

    bootstrap: function () {
      return request('/bootstrap');
    },

    login: function (usuarioId, pin) {
      return request('/auth/login', {
        method: 'POST',
        body: { usuarioId: usuarioId, pin: pin }
      }).then(function (data) {
        setToken(data.token);
        return data;
      });
    },

    logout: function () {
      return request('/auth/logout', { method: 'POST' }).catch(function () {}).then(function () {
        setToken('');
      });
    },

    getState: function () {
      return request('/state');
    },

    saveState: function (state, version) {
      return request('/state', {
        method: 'PUT',
        body: { state: state, version: version }
      });
    },

    reset: function () {
      return request('/state/reset', { method: 'POST' });
    },

    clear: function () {
      return request('/state/clear', { method: 'POST' });
    },

    backup: function () {
      return request('/backup');
    },

    importBackup: function (data) {
      return request('/backup/import', { method: 'POST', body: { data: data } });
    },

    createUser: function (data) {
      return request('/usuarios', { method: 'POST', body: data });
    },

    updateUser: function (id, data) {
      return request('/usuarios/' + encodeURIComponent(id), { method: 'PATCH', body: data });
    },

    deleteUser: function (id) {
      return request('/usuarios/' + encodeURIComponent(id), { method: 'DELETE' });
    },

    uploadImage: function (dataUrl) {
      return request('/uploads', { method: 'POST', body: { data: dataUrl } });
    }
  };
})(window.M);
