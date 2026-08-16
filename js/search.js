/**
 * search.js
 * Algoritmo próprio de correspondência entre os ingredientes do usuário
 * e as receitas da base local. Não depende de nenhuma IA externa.
 *
 * REGRA CENTRAL (reescrita): os ingredientes do usuário são a prioridade
 * máxima. Uma receita só é sugerida como "pronta para fazer" se todos os
 * seus ingredientes essenciais estiverem cobertos — pelo que o usuário
 * informou ou por itens básicos de despensa (sal, óleo, açúcar, temperos
 * secos). Ingredientes essenciais que faltam de verdade (leite, chocolate,
 * coco, queijo, carne etc.) tiram a receita da lista principal — eles não
 * "descontam pontos", eles desclassificam a receita, como um cozinheiro
 * real faria ao olhar a despensa.
 */

const TemFazSearch = (() => {
  const TAGS_PRIORIDADE_POUCOS_INGREDIENTES = [
    "econômica", "poucos ingredientes", "fim do mês", "rápida", "receita de aproveitamento",
  ];

  /**
   * Avalia uma receita contra os ingredientes do usuário (já normalizados).
   * Cada ingrediente obrigatório cai em um de três grupos:
   *  - possuidos: o usuário informou esse ingrediente;
   *  - presumidosBasicos: o usuário não informou, mas é item básico de
   *    despensa (sal, óleo, açúcar, tempero seco) — presumido disponível;
   *  - faltando: essencial de verdade que o usuário não tem. Isso é o que
   *    desclassifica a receita da lista "pronta para fazer".
   */
  function avaliarReceita(ingredientesUsuario, receita) {
    const obrigatorios = receita.ingredientes || [];
    const opcionais = receita.ingredientes_opcionais || [];

    const obrigatoriosNorm = obrigatorios.map((i) => TemFazNormalize.normalizar(i));
    const opcionaisNorm = opcionais.map((i) => TemFazNormalize.normalizar(i));

    const possuidos = [];
    const presumidosBasicos = [];
    const faltando = [];

    obrigatoriosNorm.forEach((ing, idx) => {
      const possui = ingredientesUsuario.some((u) => TemFazNormalize.ingredientesCorrespondem(u, ing));
      if (possui) {
        possuidos.push(obrigatorios[idx]);
      } else if (TemFazNormalize.ehIngredienteBasico(ing)) {
        presumidosBasicos.push(obrigatorios[idx]);
      } else {
        faltando.push(obrigatorios[idx]);
      }
    });

    const opcionaisPossuidos = [];
    opcionaisNorm.forEach((ing, idx) => {
      const possui = ingredientesUsuario.some((u) => TemFazNormalize.ingredientesCorrespondem(u, ing));
      if (possui) opcionaisPossuidos.push(opcionais[idx]);
    });

    // A compatibilidade é calculada apenas sobre os ingredientes que
    // realmente importam (obrigatórios que não são básicos de despensa).
    // Isso evita mostrar "70% de compatibilidade" numa receita que na
    // prática está faltando o ingrediente principal.
    const totalRelevante = obrigatoriosNorm.length - presumidosBasicos.length;
    const percentualObrigatorios = totalRelevante > 0
      ? (possuidos.length / totalRelevante) * 100
      : 100; // só tinha itens básicos como obrigatório: considera coberta

    const bonusOpcionais = opcionaisNorm.length
      ? (opcionaisPossuidos.length / opcionaisNorm.length) * 12
      : 0;

    // Peso principal (88%) para os ingredientes essenciais realmente
    // supridos, um pequeno bônus (12%) para opcionais — nunca o suficiente
    // para uma receita incompleta "parecer" quase pronta.
    let percentual = Math.round(percentualObrigatorios * 0.88 + bonusOpcionais);
    percentual = Math.max(0, Math.min(100, percentual));

    // Uma receita só é considerada "completa" (pronta para fazer agora)
    // quando não falta nenhum ingrediente essencial de verdade.
    const completa = faltando.length === 0;

    return {
      receita,
      percentual,
      totalObrigatorios: obrigatoriosNorm.length,
      possuiObrigatorios: possuidos.length,
      presumidosBasicos,
      faltando,
      opcionaisPossuidos,
      completa,
    };
  }

  /**
   * Busca as receitas que o usuário consegue fazer AGORA, priorizando
   * exatamente os ingredientes informados. Só entram receitas completas
   * (sem nenhum ingrediente essencial faltando) e com pelo menos um
   * ingrediente realmente informado pelo usuário.
   */
  function buscarReceitas(ingredientesUsuarioRaw, todasReceitas, opcoes = {}) {
    const { categoria = null, limite = null } = opcoes;
    const ingredientesUsuario = ingredientesUsuarioRaw
      .map((i) => TemFazNormalize.normalizar(i))
      .filter(Boolean);

    let base = todasReceitas;
    if (categoria) {
      base = base.filter((r) => r.categoria === categoria || (r.tags || []).includes(categoria));
    }

    let avaliacoes = base.map((r) => avaliarReceita(ingredientesUsuario, r));

    if (ingredientesUsuario.length > 0) {
      // Regra central: nada de ingrediente essencial faltando, e a receita
      // precisa realmente usar o que a pessoa tem — não só bater por acaso
      // em 1 item básico enquanto ignora tudo o resto.
      avaliacoes = avaliacoes.filter((a) => a.completa && a.possuiObrigatorios > 0);
    }

    avaliacoes.sort((a, b) => {
      if (b.percentual !== a.percentual) return b.percentual - a.percentual;
      if (b.possuiObrigatorios !== a.possuiObrigatorios) return b.possuiObrigatorios - a.possuiObrigatorios;
      // Em empate, prefere a receita mais enxuta (menos itens "de fora").
      return a.totalObrigatorios - b.totalObrigatorios;
    });

    if (limite) avaliacoes = avaliacoes.slice(0, limite);
    return avaliacoes;
  }

  /**
   * Quando não existe nenhuma receita pronta com exatamente o que a pessoa
   * tem, sugere alternativas honestas: receitas que ficariam prontas com
   * uma pequena compra adicional (falta só 1 ingrediente essencial) e,
   * como último recurso, receitas de poucos ingredientes em geral.
   */
  function buscarAlternativas(ingredientesUsuarioRaw, todasReceitas) {
    const ingredientesUsuario = ingredientesUsuarioRaw
      .map((i) => TemFazNormalize.normalizar(i))
      .filter(Boolean);

    const avaliacoes = todasReceitas.map((r) => avaliarReceita(ingredientesUsuario, r));

    // "Quase lá": falta exatamente 1 ingrediente essencial de verdade,
    // e a receita já usa pelo menos um ingrediente que o usuário informou.
    const quaseLa = avaliacoes
      .filter((a) => a.faltando.length === 1 && a.possuiObrigatorios > 0)
      .sort((a, b) => b.percentual - a.percentual)
      .slice(0, 6);

    // Lista as compras sugeridas de forma resumida (sem repetir o mesmo item).
    const comprasSugeridas = [...new Set(quaseLa.map((a) => a.faltando[0]))];

    const poucosIngredientes = avaliacoes
      .filter((a) => a.completa && a.possuiObrigatorios > 0 && (a.receita.tags || []).some((t) => TAGS_PRIORIDADE_POUCOS_INGREDIENTES.includes(t)))
      .sort((a, b) => b.percentual - a.percentual)
      .slice(0, 6);

    return { quaseLa, poucosIngredientes, comprasSugeridas };
  }

  return { avaliarReceita, buscarReceitas, buscarAlternativas };
})();
