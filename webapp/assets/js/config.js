/* =========================================================
   Roble & Co. — configuración de conexión
   ========================================================= */
(function () {
  'use strict';

  var override = window.ROBLECO_API || '';
  var api = override;

  if (!api) {
    if (location.port === '3000') {
      api = '/api';
    } else if (location.protocol === 'file:') {
      api = 'http://192.168.0.115:3000/api';
    } else if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
      api = 'http://127.0.0.1:3000/api';
    } else {
      api = 'http://192.168.0.115:3000/api';
    }
  }

  window.ROBLECO_CONFIG = {
    apiBase: String(api).replace(/\/+$/, ''),
    modo: location.port === '3000' ? 'servidor' : 'externo'
  };
})();
