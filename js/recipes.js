/**
 * recipes.js
 * Carrega a base local de receitas (data/recipes.json) e mantém em memória.
 * Não faz nenhuma chamada a servidores externos.
 */

const TemFazRecipes = (() => {
  let cache = null;

  async function carregar() {
    if (cache) return cache;
    const resposta = await fetch("data/recipes.json");
    if (!resposta.ok) throw new Error("Não foi possível carregar a base de receitas.");
    const json = await resposta.json();
    cache = json.receitas || [];
    return cache;
  }

  function todas() {
    return cache || [];
  }

  function porId(id) {
    return (cache || []).find((r) => String(r.id) === String(id));
  }

  function categorias() {
    const set = new Set();
    (cache || []).forEach((r) => set.add(r.categoria));
    return [...set];
  }

  return { carregar, todas, porId, categorias };
})();
