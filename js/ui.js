/**
 * ui.js
 * Toda a interação de tela do Tem&Faz: navegação entre telas,
 * chips de ingredientes, upload de foto (local, sem envio a servidor),
 * carregamento simulado, renderização de resultados e detalhe da receita.
 */

const TemFazUI = (() => {
  const CATEGORIAS = [
    { nome: "Almoço", emoji: "🍛" },
    { nome: "Massas", emoji: "🍝" },
    { nome: "Café da manhã", emoji: "🍳" },
    { nome: "Lanches", emoji: "🥪" },
    { nome: "Bolos", emoji: "🍰" },
    { nome: "Sobremesas", emoji: "🍮" },
    { nome: "Doces", emoji: "🍫" },
    { nome: "Frango", emoji: "🍗" },
    { nome: "Carnes", emoji: "🥩" },
    { nome: "Peixes", emoji: "🐟" },
    { nome: "Batatas", emoji: "🥔" },
    { nome: "Arroz", emoji: "🍚" },
    { nome: "Receitas rápidas", emoji: "🍲" },
    { nome: "Econômicas", emoji: "💰" },
    { nome: "Poucos ingredientes", emoji: "🧺", ehTag: true },
    { nome: "Receitas de despensa", emoji: "📦", ehTag: true },
  ];

  const MENSAGENS_CARREGAMENTO = [
    "Analisando seus ingredientes...",
    "Procurando combinações...",
    "Encontrando a melhor receita para você...",
    "Preparando sua receita...",
  ];

  let estado = {
    ingredientes: [], // strings cruas digitadas/da foto
    ultimaAvaliacaoPorId: {}, // cache das avaliações da última busca, por id de receita
    ultimaOrigem: null, // "busca" | "categoria" | "favoritas" | "historico"
    telaAnterior: "inicio",
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function mostrarTela(id) {
    $$("[data-tela]").forEach((t) => (t.hidden = t.id !== `tela-${id}`));
    $$(".nav-inferior__item").forEach((b) =>
      b.classList.toggle("is-ativo", b.dataset.nav === id)
    );
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  }

  function mostrarToast(texto) {
    let toast = $("#toast-temefaz");
    if (!toast) {
      toast = document.createElement("div");
      toast.className = "toast";
      toast.id = "toast-temefaz";
      document.body.appendChild(toast);
    }
    toast.textContent = texto;
    toast.classList.add("mostrar");
    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => toast.classList.remove("mostrar"), 2200);
  }

  // ---------------------- CHIPS DE INGREDIENTES ----------------------
  function renderChips() {
    const lista = $("#lista-chips");
    lista.innerHTML = "";
    const tpl = $("#tpl-chip");
    estado.ingredientes.forEach((ing, idx) => {
      const node = tpl.content.cloneNode(true);
      node.querySelector(".chip__texto").textContent = ing;
      node.querySelector(".chip__remover").addEventListener("click", () => {
        estado.ingredientes.splice(idx, 1);
        renderChips();
      });
      lista.appendChild(node);
    });
  }

  function adicionarIngredienteTexto(texto) {
    const partes = texto.split(",").map((p) => p.trim()).filter(Boolean);
    partes.forEach((p) => {
      const jaExiste = estado.ingredientes.some(
        (i) => i.toLowerCase() === p.toLowerCase()
      );
      if (!jaExiste) estado.ingredientes.push(p);
    });
    renderChips();
  }

  function iniciarEntradaIngredientes() {
    const input = $("#input-ingrediente");
    const btnAdd = $("#btn-add-ingrediente");
    const confirmar = () => {
      if (input.value.trim()) {
        adicionarIngredienteTexto(input.value);
        input.value = "";
      }
      input.focus();
    };
    btnAdd.addEventListener("click", confirmar);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        confirmar();
      }
    });
  }

  // ---------------------- FOTO ----------------------
  function iniciarFoto() {
    const btnAbrir = $("#btn-abrir-foto");
    const inputFoto = $("#input-foto");
    const wrap = $("#foto-preview-wrap");
    const img = $("#foto-preview");
    const btnUsar = $("#btn-usar-descricao");

    btnAbrir.addEventListener("click", () => inputFoto.click());

    inputFoto.addEventListener("change", () => {
      const arquivo = inputFoto.files && inputFoto.files[0];
      if (!arquivo) return;
      const leitor = new FileReader();
      leitor.onload = (e) => {
        img.src = e.target.result; // permanece só na sessão, em memória local
        wrap.hidden = false;
        wrap.scrollIntoView({ behavior: "smooth", block: "nearest" });
      };
      leitor.readAsDataURL(arquivo);
    });

    btnUsar.addEventListener("click", () => {
      const texto = $("#input-descricao-foto").value.trim();
      if (!texto) {
        mostrarToast("Descreva o que aparece na foto primeiro.");
        return;
      }
      const extraidos = TemFazNormalize.extrairListaDeTexto(texto);
      extraidos.forEach((ing) => adicionarIngredienteTexto(ing));
      mostrarToast("Ingredientes da foto adicionados!");
    });
  }

  // ---------------------- CATEGORIAS ----------------------
  function renderCategorias() {
    const grid = $("#grid-categorias");
    grid.innerHTML = "";
    CATEGORIAS.forEach((cat) => {
      const btn = document.createElement("button");
      btn.className = "categoria-btn";
      btn.innerHTML = `<span class="categoria-btn__emoji">${cat.emoji}</span><span>${cat.nome}</span>`;
      btn.addEventListener("click", () => buscarPorCategoria(cat));
      grid.appendChild(btn);
    });
  }

  function buscarPorCategoria(cat) {
    const todas = TemFazRecipes.todas();
    const filtradas = todas.filter((r) =>
      cat.ehTag ? (r.tags || []).includes(mapaTag(cat.nome)) : r.categoria === cat.nome
    );
    const avaliacoes = filtradas.map((r) =>
      TemFazSearch.avaliarReceita(
        estado.ingredientes.map((i) => TemFazNormalize.normalizar(i)),
        r
      )
    );
    avaliacoes.sort((a, b) => b.percentual - a.percentual);
    estado.ultimaOrigem = "categoria";
    renderResultados({
      titulo: cat.nome,
      sub: `${filtradas.length} receita${filtradas.length === 1 ? "" : "s"} nessa categoria`,
      principais: avaliacoes,
      alternativas: null,
    });
    mostrarTela("resultados");
  }

  function mapaTag(nomeCategoria) {
    const mapa = {
      "Poucos ingredientes": "poucos ingredientes",
      "Receitas de despensa": "receitas de despensa",
    };
    return mapa[nomeCategoria] || nomeCategoria.toLowerCase();
  }

  // ---------------------- GERAR RECEITA (carregamento + busca) ----------------------
  function iniciarBotaoGerar() {
    $("#btn-gerar-receita").addEventListener("click", () => {
      if (estado.ingredientes.length === 0) {
        mostrarToast("Adicione pelo menos um ingrediente para continuar.");
        return;
      }
      rodarCarregamentoEBuscar();
    });

    $("#btn-ver-economicas").addEventListener("click", () => {
      buscarPorCategoria({ nome: "Econômicas" });
    });
  }

  function rodarCarregamentoEBuscar() {
    mostrarTela("carregamento");
    const textoEl = $("#texto-carregamento");
    let i = 0;
    textoEl.textContent = MENSAGENS_CARREGAMENTO[0];
    const intervalo = setInterval(() => {
      i = (i + 1) % MENSAGENS_CARREGAMENTO.length;
      textoEl.textContent = MENSAGENS_CARREGAMENTO[i];
    }, 800);

    const duracao = 3000 + Math.floor(Math.random() * 900); // ~3 a 3.9s
    setTimeout(() => {
      clearInterval(intervalo);
      executarBusca();
    }, duracao);
  }

  function executarBusca() {
    const todas = TemFazRecipes.todas();
    const resultados = TemFazSearch.buscarReceitas(estado.ingredientes, todas, { limite: 12 });
    estado.ultimaOrigem = "busca";

    if (resultados.length === 0) {
      const alt = TemFazSearch.buscarAlternativas(estado.ingredientes, todas);
      const temAlgumaSugestao = alt.quaseLa.length > 0 || alt.poucosIngredientes.length > 0;
      const sub = temAlgumaSugestao
        ? "Com esses ingredientes existem poucas opções prontas. Com uma pequena compra adicional, você consegue preparar:"
        : "Com esses ingredientes ainda não temos nenhuma receita completa na base. Que tal informar mais alguns itens que você tem em casa?";
      renderResultados({
        titulo: "Não encontramos uma receita pronta com exatamente isso",
        sub,
        principais: [],
        alternativas: alt,
      });
    } else {
      renderResultados({
        titulo: "Encontramos uma receita para você!",
        sub: null,
        principais: resultados,
        alternativas: null,
      });
    }
    mostrarTela("resultados");
  }

  // ---------------------- RENDERIZAÇÃO DE RESULTADOS ----------------------
  function potinhoHTML(percentual) {
    return `
      <div class="potinho" aria-hidden="true">
        <div class="potinho__fill" style="height:${percentual}%"></div>
        <div class="potinho__pct">${percentual}%</div>
      </div>`;
  }

  function cardReceitaHTML(avaliacao, destaque) {
    const r = avaliacao.receita;
    const faltamText =
      avaliacao.faltando.length === 1
        ? `Falta apenas: ${avaliacao.faltando[0]}`
        : avaliacao.faltando.length > 1
        ? `Falta: ${avaliacao.faltando.join(", ")}`
        : `Você tem tudo!`;
    return `
      <button class="receita-card" data-id="${r.id}">
        ${potinhoHTML(avaliacao.percentual)}
        <div class="receita-card__corpo">
          <p class="receita-card__nome">${r.nome}</p>
          <p class="receita-card__meta">Você tem ${avaliacao.possuiObrigatorios} de ${avaliacao.totalObrigatorios} ingredientes</p>
          <div class="receita-card__tags">
            ${avaliacao.faltando.length > 0 ? `<span class="tag-mini tag-mini--falta">${faltamText}</span>` : `<span class="tag-mini">Completa</span>`}
            ${(r.tags || []).slice(0, 2).map((t) => `<span class="tag-mini">${t}</span>`).join("")}
          </div>
        </div>
      </button>`;
  }

  function renderResultados({ titulo, sub, principais, alternativas }) {
    $("#resultados-titulo").textContent = titulo;
    const subEl = $("#resultados-sub");
    if (sub) {
      subEl.textContent = sub;
      subEl.hidden = false;
    } else {
      subEl.hidden = true;
    }

    const lista = $("#resultados-lista");
    lista.innerHTML = "";

    if (principais && principais.length > 0) {
      const rotulos = ["Melhor combinação", "Outra opção", "Você também pode fazer"];
      principais.forEach((av, idx) => {
        if (idx < 3) {
          const h = document.createElement("p");
          h.className = "resultados__destaque-titulo";
          h.textContent = rotulos[Math.min(idx, rotulos.length - 1)];
          lista.appendChild(h);
        }
        lista.insertAdjacentHTML("beforeend", cardReceitaHTML(av, idx === 0));
      });
    }

    if (alternativas) {
      if (alternativas.quaseLa.length > 0) {
        lista.insertAdjacentHTML(
          "beforeend",
          `<p class="resultados__destaque-titulo">Com apenas mais 1 ingrediente você pode fazer</p>`
        );
        if (alternativas.comprasSugeridas && alternativas.comprasSugeridas.length > 0) {
          lista.insertAdjacentHTML(
            "beforeend",
            `<p class="resultados__dica-compra">🛒 Pequena compra que abre várias opções: ${alternativas.comprasSugeridas.slice(0, 4).join(", ")}</p>`
          );
        }
        alternativas.quaseLa.forEach((av) => lista.insertAdjacentHTML("beforeend", cardReceitaHTML(av)));
      }
      if (alternativas.poucosIngredientes.length > 0) {
        lista.insertAdjacentHTML(
          "beforeend",
          `<p class="resultados__destaque-titulo">Receitas com poucos ingredientes</p>`
        );
        alternativas.poucosIngredientes.forEach((av) => lista.insertAdjacentHTML("beforeend", cardReceitaHTML(av)));
      }
      if (alternativas.quaseLa.length === 0 && alternativas.poucosIngredientes.length === 0) {
        lista.innerHTML = `<div class="vazio">Não encontramos nada parecido ainda. Tente adicionar mais ingredientes ou veja as categorias na tela inicial.</div>`;
      }
    }

    if ((!principais || principais.length === 0) && !alternativas) {
      lista.innerHTML = `<div class="vazio">Nenhuma receita encontrada nessa categoria.</div>`;
    }

    lista.querySelectorAll(".receita-card").forEach((card) => {
      card.addEventListener("click", () => abrirDetalhe(card.dataset.id));
    });
  }

  // ---------------------- DETALHE DA RECEITA ----------------------
  function abrirDetalhe(id) {
    const r = TemFazRecipes.porId(id);
    if (!r) return;
    TemFazFavorites.registrarVisualizacao(id);

    const ingredientesUsuarioNorm = estado.ingredientes.map((i) => TemFazNormalize.normalizar(i));
    const avaliacao = TemFazSearch.avaliarReceita(ingredientesUsuarioNorm, r);

    const linhasIngredientes = (r.ingredientes || [])
      .map((ing) => {
        const norm = TemFazNormalize.normalizar(ing);
        const tem = ingredientesUsuarioNorm.some((u) => TemFazNormalize.ingredientesCorrespondem(u, norm));
        if (tem) {
          return `<div class="ingrediente-linha tem">
            <span class="marca">✓</span>
            <span class="texto">${ing}</span>
          </div>`;
        }
        const basico = TemFazNormalize.ehIngredienteBasico(norm);
        if (basico) {
          return `<div class="ingrediente-linha basico">
            <span class="marca">•</span>
            <span class="texto">${ing}</span>
            <span class="badge-opcional">item básico, normalmente em casa</span>
          </div>`;
        }
        return `<div class="ingrediente-linha falta">
          <span class="marca">!</span>
          <span class="texto">${ing}</span>
        </div>`;
      })
      .join("");

    const linhasOpcionais = (r.ingredientes_opcionais || [])
      .map(
        (ing) => `<div class="ingrediente-linha opcional">
          <span class="marca">+</span>
          <span class="texto">${ing}</span>
          <span class="badge-opcional">opcional</span>
        </div>`
      )
      .join("");

    const passos = (r.modo_de_preparo || [])
      .map(
        (p, i) => `<div class="passo">
          <div class="passo__numero">${i + 1}</div>
          <div class="passo__corpo"><h4>${p.titulo}</h4><p>${p.texto}</p></div>
        </div>`
      )
      .join("");

    const badgesTempo = [];
    if (r.tempo_preparo) badgesTempo.push(`⏱ Preparo: ${r.tempo_preparo} min`);
    if (r.tempo_cozimento) badgesTempo.push(`🔥 Cozimento: ${r.tempo_cozimento} min`);
    if (r.tempo_preparo || r.tempo_cozimento) {
      const total = (r.tempo_preparo || 0) + (r.tempo_cozimento || 0);
      badgesTempo.push(`⏱ Total: ${total} min`);
    }
    if (r.temperatura_forno) badgesTempo.push(`🌡 Forno: ${r.temperatura_forno}°C`);
    if (r.rendimento) badgesTempo.push(`🍽 Rende: ${r.rendimento}`);
    if (r.dificuldade) badgesTempo.push(`📊 Dificuldade: ${r.dificuldade}`);

    const ehFav = TemFazFavorites.ehFavorito(r.id);

    let textoCompat;
    if (avaliacao.totalObrigatorios === 0) {
      textoCompat = "Confira a receita completa";
    } else if (avaliacao.completa) {
      textoCompat = `${avaliacao.percentual}% de compatibilidade · Você tem tudo que precisa`;
    } else {
      textoCompat = `${avaliacao.percentual}% de compatibilidade · Falta: ${avaliacao.faltando.join(", ")}`;
    }

    $("#detalhe-conteudo").innerHTML = `
      <h2 class="detalhe__titulo">${r.nome}</h2>
      <div class="detalhe__compat ${avaliacao.totalObrigatorios > 0 && !avaliacao.completa ? "detalhe__compat--incompleta" : ""}">
        ${textoCompat}
      </div>
      <div class="detalhe__tempos">
        ${badgesTempo.map((b) => `<span class="tempo-badge">${b}</span>`).join("")}
      </div>
      <div class="detalhe__secao">
        <h3>Ingredientes</h3>
        ${linhasIngredientes}
        ${linhasOpcionais}
      </div>
      <div class="detalhe__secao">
        <h3>Modo de preparo</h3>
        ${passos}
      </div>
      <div class="detalhe__acoes">
        <button class="acao-btn ${ehFav ? "is-favorito" : ""}" id="btn-favoritar">❤️ ${ehFav ? "Favoritada" : "Favoritar"}</button>
        <button class="acao-btn" id="btn-copiar">📋 Copiar</button>
        <button class="acao-btn" id="btn-compartilhar">📤 Compartilhar</button>
      </div>
    `;

    $("#btn-favoritar").addEventListener("click", () => {
      const novoEstado = TemFazFavorites.alternarFavorito(r.id);
      const btn = $("#btn-favoritar");
      btn.classList.toggle("is-favorito", novoEstado);
      btn.innerHTML = `❤️ ${novoEstado ? "Favoritada" : "Favoritar"}`;
      mostrarToast(novoEstado ? "Adicionada às favoritas." : "Removida das favoritas.");
    });

    $("#btn-copiar").addEventListener("click", () => copiarReceita(r));
    $("#btn-compartilhar").addEventListener("click", () => compartilharReceita(r));

    mostrarTela("detalhe");
  }

  function textoReceitaParaCopiar(r) {
    const ingredientes = (r.ingredientes || []).map((i) => `- ${i}`).join("\n");
    const passos = (r.modo_de_preparo || [])
      .map((p, i) => `${i + 1}. ${p.titulo}: ${p.texto}`)
      .join("\n");
    return `${r.nome}\n\nIngredientes:\n${ingredientes}\n\nModo de preparo:\n${passos}\n\nReceita encontrada no Tem&Faz.`;
  }

  async function copiarReceita(r) {
    const texto = textoReceitaParaCopiar(r);
    try {
      await navigator.clipboard.writeText(texto);
      mostrarToast("Receita copiada!");
    } catch (e) {
      mostrarToast("Não foi possível copiar automaticamente.");
    }
  }

  async function compartilharReceita(r) {
    const texto = textoReceitaParaCopiar(r);
    if (navigator.share) {
      try {
        await navigator.share({ title: r.nome, text: texto });
      } catch (e) {
        /* usuário cancelou o compartilhamento */
      }
    } else {
      copiarReceita(r);
      mostrarToast("Compartilhamento não é suportado aqui. Receita copiada!");
    }
  }

  // ---------------------- FAVORITAS / HISTÓRICO ----------------------
  function renderFavoritas() {
    const ids = TemFazFavorites.listarFavoritos();
    const lista = $("#favoritas-lista");
    if (ids.length === 0) {
      lista.innerHTML = `<div class="vazio">Você ainda não favoritou nenhuma receita.<br/>Toque no ❤️ dentro de uma receita para guardá-la aqui.</div>`;
      return;
    }
    const receitas = ids.map((id) => TemFazRecipes.porId(id)).filter(Boolean);
    const ingredientesUsuarioNorm = estado.ingredientes.map((i) => TemFazNormalize.normalizar(i));
    const avaliacoes = receitas.map((r) => TemFazSearch.avaliarReceita(ingredientesUsuarioNorm, r));
    lista.innerHTML = avaliacoes.map((av) => cardReceitaHTML(av)).join("");
    lista.querySelectorAll(".receita-card").forEach((card) => {
      card.addEventListener("click", () => abrirDetalhe(card.dataset.id));
    });
  }

  function renderHistorico() {
    const ids = TemFazFavorites.listarHistorico();
    const lista = $("#historico-lista");
    if (ids.length === 0) {
      lista.innerHTML = `<div class="vazio">Nenhuma receita visualizada ainda.</div>`;
      return;
    }
    const receitas = ids.map((id) => TemFazRecipes.porId(id)).filter(Boolean);
    const ingredientesUsuarioNorm = estado.ingredientes.map((i) => TemFazNormalize.normalizar(i));
    const avaliacoes = receitas.map((r) => TemFazSearch.avaliarReceita(ingredientesUsuarioNorm, r));
    lista.innerHTML = avaliacoes.map((av) => cardReceitaHTML(av)).join("");
    lista.querySelectorAll(".receita-card").forEach((card) => {
      card.addEventListener("click", () => abrirDetalhe(card.dataset.id));
    });
  }

  // ---------------------- NAVEGAÇÃO ----------------------
  function iniciarNavegacao() {
    $$("[data-nav]").forEach((el) => {
      el.addEventListener("click", () => {
        const destino = el.dataset.nav;
        if (destino === "favoritas") renderFavoritas();
        if (destino === "historico") renderHistorico();
        mostrarTela(destino);
      });
    });
    $$("[data-voltar]").forEach((el) => {
      el.addEventListener("click", () => mostrarTela(el.dataset.voltar));
    });
    $("#btn-voltar-detalhe").addEventListener("click", () => {
      mostrarTela(estado.ultimaOrigem === "categoria" || estado.ultimaOrigem === "busca" ? "resultados" : "favoritas");
    });
    $("#btn-abrir-historico").addEventListener("click", () => {
      renderHistorico();
      mostrarTela("historico");
    });
  }

  function iniciar() {
    renderChips();
    renderCategorias();
    iniciarEntradaIngredientes();
    iniciarFoto();
    iniciarBotaoGerar();
    iniciarNavegacao();
  }

  return { iniciar };
})();
