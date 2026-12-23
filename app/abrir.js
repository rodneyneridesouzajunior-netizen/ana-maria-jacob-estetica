// Abre o aplicativo da clínica. Um link de convite ou de nova senha chega com
// dados de acesso no endereço: só esses dados seguem adiante, para a pessoa
// conseguir criar a própria senha; qualquer outro parâmetro é descartado.
(function () {
  var allowed = ['token_hash', 'type', 'error', 'error_code', 'error_description'];
  var incoming = new URLSearchParams(location.search);
  var kept = new URLSearchParams();
  allowed.forEach(function (key) { if (incoming.has(key)) kept.set(key, incoming.get(key)); });
  kept.set('v', String(Math.floor(Date.now() / 60000)));
  var search = kept.toString();
  location.replace('../painel/piloto-simples/connected.html' + (search ? '?' + search : '') + (location.hash || '#hoje'));
})();
