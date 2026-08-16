/**
 * app.js
 * Ponto de entrada do Tem&Faz: carrega a base local de receitas,
 * inicializa a interface e registra o service worker (PWA/offline).
 */

document.addEventListener("DOMContentLoaded", async () => {
  try {
    await TemFazRecipes.carregar();
  } catch (erro) {
    console.error("Erro ao carregar a base de receitas:", erro);
  }
  TemFazUI.iniciar();
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    // Caminho relativo para funcionar em qualquer subpasta do GitHub Pages.
    navigator.serviceWorker.register("service-worker.js").catch((erro) => {
      console.warn("Não foi possível registrar o service worker:", erro);
    });
  });
}
