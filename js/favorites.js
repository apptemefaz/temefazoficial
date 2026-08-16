/**
 * favorites.js
 * Favoritos e histórico salvos localmente no dispositivo (localStorage).
 * Não depende de nenhum servidor ou conta de usuário.
 */

const TemFazFavorites = (() => {
  const CHAVE_FAVORITOS = "temefaz_favoritos";
  const CHAVE_HISTORICO = "temefaz_historico";
  const MAX_HISTORICO = 20;

  function _ler(chave) {
    try {
      const bruto = localStorage.getItem(chave);
      return bruto ? JSON.parse(bruto) : [];
    } catch (e) {
      return [];
    }
  }

  function _salvar(chave, valor) {
    try {
      localStorage.setItem(chave, JSON.stringify(valor));
    } catch (e) {
      // Armazenamento indisponível (modo privado, etc.) — ignora silenciosamente.
    }
  }

  function listarFavoritos() {
    return _ler(CHAVE_FAVORITOS);
  }

  function ehFavorito(id) {
    return listarFavoritos().includes(String(id));
  }

  function alternarFavorito(id) {
    const atual = listarFavoritos();
    const idStr = String(id);
    let novo;
    if (atual.includes(idStr)) {
      novo = atual.filter((x) => x !== idStr);
    } else {
      novo = [...atual, idStr];
    }
    _salvar(CHAVE_FAVORITOS, novo);
    return novo.includes(idStr);
  }

  function listarHistorico() {
    return _ler(CHAVE_HISTORICO);
  }

  function registrarVisualizacao(id) {
    const idStr = String(id);
    let historico = listarHistorico().filter((x) => x !== idStr);
    historico.unshift(idStr);
    historico = historico.slice(0, MAX_HISTORICO);
    _salvar(CHAVE_HISTORICO, historico);
  }

  function limparHistorico() {
    _salvar(CHAVE_HISTORICO, []);
  }

  return {
    listarFavoritos,
    ehFavorito,
    alternarFavorito,
    listarHistorico,
    registrarVisualizacao,
    limparHistorico,
  };
})();
