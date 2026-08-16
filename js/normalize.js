/**
 * normalize.js
 * Normalização de ingredientes: remove acentos, plural simples,
 * qualificadores de preparo ("picado", "ralado", "cozido"...) e aplica
 * um dicionário de sinônimos para que "tomate", "Tomates" e
 * "tomate fresco" sejam tratados como o mesmo ingrediente-base.
 */

const TemFazNormalize = (() => {
  // Palavras que descrevem preparo/estado, não o ingrediente em si.
  const QUALIFICADORES = [
    "cozido", "cozida", "cozidos", "cozidas",
    "picado", "picada", "picados", "picadas",
    "ralado", "ralada", "ralados", "raladas",
    "moido", "moida", "moidos", "moidas",
    "moído", "moída",
    "desfiado", "desfiada", "desfiados", "desfiadas",
    "fresco", "fresca", "frescos", "frescas",
    "fatiado", "fatiada", "fatiados", "fatiadas",
    "em cubos", "em rodelas", "em pedacos", "em pedaços",
    "grande", "grandes", "pequeno", "pequena", "pequenos", "pequenas",
    "maduro", "madura", "maduros", "maduras",
    "temperado", "temperada",
    "cru", "crua", "crus", "cruas",
    "in natura",
  ];

  // Sinônimos e variações comuns -> forma canônica usada na busca.
  const SINONIMOS = {
    "ovos": "ovo",
    "ovo caipira": "ovo",
    "tomates": "tomate",
    "tomate maduro": "tomate",
    "cebolas": "cebola",
    "cebola roxa": "cebola",
    "cebola branca": "cebola",
    "alhos": "alho",
    "dente de alho": "alho",
    "dentes de alho": "alho",
    "batatas": "batata",
    "batata inglesa": "batata",
    "batata comum": "batata",
    "cenouras": "cenoura",
    "queijos": "queijo",
    "queijo mussarela": "queijo",
    "queijo muçarela": "queijo",
    "queijo prato": "queijo",
    "queijo minas": "queijo",
    "presuntos": "presunto",
    "farinha": "farinha de trigo",
    "farinha de trigo comum": "farinha de trigo",
    "acucar": "açúcar",
    "acucar refinado": "açúcar",
    "açúcar refinado": "açúcar",
    "oleo": "óleo",
    "oleo de soja": "óleo",
    "óleo de soja": "óleo",
    "manteigas": "manteiga",
    "margarinas": "manteiga",
    "margarina": "manteiga",
    "coco": "coco ralado",
    "coco fresco": "coco ralado",
    "leites": "leite",
    "leite integral": "leite",
    "leite in natura": "leite",
    "arroz branco": "arroz",
    "arroz cozido": "arroz cozido",
    "feijao": "feijão",
    "feijao cozido": "feijão cozido",
    "feijão preto": "feijão",
    "feijão carioca": "feijão",
    "macarrao": "macarrão",
    "macarrão espaguete": "macarrão",
    "espaguete": "macarrão",
    "massa": "macarrão",
    "milho verde": "milho",
    "milho em conserva": "milho",
    "ervilhas": "ervilha",
    "creme de leite fresco": "creme de leite",
    "leite condensado light": "leite condensado",
    "chocolate em po": "chocolate em pó",
    "achocolatado em po": "achocolatado",
    "coco ralado seco": "coco ralado",
    "fermento em po": "fermento",
    "fermento quimico": "fermento",
    "fermento em pó": "fermento",
    "aveia em flocos": "aveia",
    "biscoito maisena": "bolacha",
    "biscoito": "bolacha",
    "bolachas": "bolacha",
    "polvilho azedo": "polvilho",
    "polvilho doce": "polvilho",
    "pao": "pão",
    "pao frances": "pão",
    "pão francês": "pão",
    "pao de forma": "pão de forma",
    "molho de tomate pronto": "molho de tomate",
    "extrato de tomate": "molho de tomate",
    "cheiro verde": "cheiro-verde",
    "salsinha e cebolinha": "cheiro-verde",
    "pimenta do reino": "pimenta-do-reino",
    "caldo de galinha": "caldo de galinha",
    "tablete de caldo de galinha": "caldo de galinha",
    "peito de frango": "peito de frango",
    "file de frango": "peito de frango",
    "filé de frango": "peito de frango",
    "frango": "peito de frango",
    "carne moida": "carne moída",
    "carne bovina moida": "carne moída",
    "bife": "carne bovina em bifes",
    "carne bovina": "carne bovina em bifes",
    "atum em lata": "atum",
    "sardinha em lata": "sardinha",
    "banana prata": "banana",
    "bananas": "banana",
  };

  // Itens que praticamente toda cozinha tem — não devem ser tratados como
  // ingrediente "faltando" nem reduzir a compatibilidade de uma receita.
  // Mantido deliberadamente curto: só sal, água, óleo/gordura, açúcar e
  // temperos secos básicos. Itens substanciais (leite, manteiga, queijo,
  // chocolate, coco...) NÃO entram aqui — precisam estar na lista do usuário.
  const INGREDIENTES_BASICOS_BRUTOS = [
    "sal", "agua", "acucar", "oleo", "azeite",
    "pimenta-do-reino", "pimenta do reino", "oregano", "cominho",
    "acafrao", "colorau", "paprica", "louro", "canela", "cravo",
    "erva-doce", "erva doce", "caldo de galinha", "caldo de carne",
    "fermento",
  ];

  // Palavras de quantidade/medida que a pessoa costuma digitar junto do
  // ingrediente ("1 lata de leite condensado", "3 ovos", "meio quilo de
  // fubá") e que precisam ser descartadas antes de comparar — senão
  // "leite condensado" nunca bateria com o mesmo item da receita.
  const UNIDADES_MEDIDA = [
    "colher de sopa", "colher de cha", "colher de café", "colheres de sopa", "colheres de cha",
    "xicara de cha", "xicara de café", "copo americano",
    "kg", "kilo", "kilos", "quilo", "quilos", "g", "mg", "gramas", "grama",
    "ml", "litro", "litros", "l",
    "colher", "colheres", "xicara", "xicaras", "copo", "copos",
    "unidade", "unidades", "und", "un",
    "pacote", "pacotes", "lata", "latas", "pote", "potes",
    "dente", "dentes", "folha", "folhas", "maco", "macos",
    "pitada", "pitadas", "fatia", "fatias", "pedaco", "pedacos",
    "duzia", "duzias", "punhado", "punhados", "ramo", "ramos",
    "fio", "fios", "tablete", "tabletes", "sache", "saches",
    "embalagem", "embalagens", "caixa", "caixas", "garrafa", "garrafas",
  ];
  const NUMEROS_POR_EXTENSO = ["meio", "meia", "um", "uma", "dois", "duas", "tres", "quatro", "cinco", "seis"];

  function removerQuantidades(texto) {
    let resultado = texto;
    // Número no início (inteiro, decimal ou fração: "1", "1,5", "1/2").
    resultado = resultado.replace(/^\s*\d+(\/\d+)?([.,]\d+)?\s*/, "");
    // Quantidade por extenso no início ("meio", "duas"...).
    const regexExtenso = new RegExp(`^(${NUMEROS_POR_EXTENSO.join("|")})\\s+`, "i");
    resultado = resultado.replace(regexExtenso, "");
    // Unidade de medida no início, engolindo um "de/do/da" logo depois
    // ("lata de leite condensado" -> "leite condensado").
    const unidadesOrdenadas = [...UNIDADES_MEDIDA].sort((a, b) => b.length - a.length);
    const regexUnidade = new RegExp(`^(${unidadesOrdenadas.join("|")})\\s+(de\\s+|do\\s+|da\\s+)?`, "i");
    resultado = resultado.replace(regexUnidade, "");
    return resultado.trim();
  }

  function removerAcentos(texto) {
    return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function singularizar(palavra) {
    if (palavra.length <= 3) return palavra;
    if (palavra.endsWith("oes")) return palavra.slice(0, -3) + "ao";
    if (palavra.endsWith("aes")) return palavra.slice(0, -3) + "ao";
    if (palavra.endsWith("res")) return palavra.slice(0, -2);
    if (palavra.endsWith("s") && !palavra.endsWith("ss")) return palavra.slice(0, -1);
    return palavra;
  }

  function limparQualificadores(texto) {
    let resultado = texto;
    QUALIFICADORES.forEach((q) => {
      const semAcento = removerAcentos(q);
      const regex = new RegExp(`\\b${semAcento}\\b`, "g");
      resultado = resultado.replace(regex, "");
    });
    return resultado.replace(/\s+/g, " ").trim();
  }

  /**
   * Normaliza um texto de ingrediente para uma forma "base" comparável.
   * Retorna string em minúsculas, sem acento, sem qualificadores de
   * preparo, com plural simples reduzido e sinônimos resolvidos.
   */
  function normalizar(textoOriginal) {
    if (!textoOriginal) return "";
    let texto = removerAcentos(String(textoOriginal).toLowerCase().trim());
    texto = texto.replace(/[.,;!?()]/g, " ");
    texto = texto.replace(/\s+/g, " ").trim();
    texto = removerQuantidades(texto);

    // Aplica sinônimos diretos (com e sem acento) antes de mexer no plural.
    const chaveSinonimo = Object.keys(SINONIMOS).find(
      (k) => removerAcentos(k) === texto
    );
    if (chaveSinonimo) {
      texto = removerAcentos(SINONIMOS[chaveSinonimo]);
    }

    texto = limparQualificadores(texto);

    // Singulariza cada palavra do termo (para termos compostos como "ovos caipiras").
    const partes = texto.split(" ").filter(Boolean).map(singularizar);
    let base = partes.join(" ").trim();

    // Segunda passada de sinônimos, já sem qualificadores/plural.
    const chaveSinonimo2 = Object.keys(SINONIMOS).find(
      (k) => removerAcentos(k) === base
    );
    if (chaveSinonimo2) {
      base = removerAcentos(SINONIMOS[chaveSinonimo2]);
    }

    return base;
  }

  // Construído sob demanda (na primeira chamada) reaproveitando a própria
  // função `normalizar`, para que os básicos passem pelas mesmas regras
  // de acento/plural/sinônimo que qualquer outro ingrediente.
  let _setBasicos = null;
  function _obterSetBasicos() {
    if (!_setBasicos) {
      _setBasicos = new Set(INGREDIENTES_BASICOS_BRUTOS.map((i) => normalizar(i)));
    }
    return _setBasicos;
  }

  /**
   * Diz se um ingrediente (já normalizado) é um item básico de despensa
   * que pode ser presumido como disponível (sal, óleo, açúcar, temperos
   * secos comuns), mesmo que o usuário não o tenha informado.
   */
  function ehIngredienteBasico(ingredienteNormalizado) {
    if (!ingredienteNormalizado) return false;
    const set = _obterSetBasicos();
    if (set.has(ingredienteNormalizado)) return true;
    // Também aceita correspondência parcial (ex: "caldo de galinha em tablete").
    return [...set].some((basico) => ingredientesCorrespondem(basico, ingredienteNormalizado));
  }

  /**
   * Extrai uma lista de ingredientes normalizados a partir de um texto livre
   * (usado tanto para a lista digitada quanto para a descrição da foto).
   * Aceita separação por vírgula, quebra de linha ou " e ".
   */
  function extrairListaDeTexto(texto) {
    if (!texto) return [];
    const partes = texto
      .split(/,|\n|\be\b/i)
      .map((p) => p.trim())
      .filter(Boolean);
    const normalizados = partes.map(normalizar).filter(Boolean);
    return [...new Set(normalizados)];
  }

  /**
   * Verifica se dois ingredientes normalizados "batem". Usa igualdade
   * exata de propósito — depois de remover quantidade, qualificadores de
   * preparo, plural e aplicar sinônimos, dois ingredientes realmente
   * equivalentes já normalizam para a mesma string. Uma correspondência
   * "por palavra em comum" foi removida porque gerava falso positivo:
   * "leite" batia com "leite condensado", que é outro produto.
   */
  function ingredientesCorrespondem(a, b) {
    if (!a || !b) return false;
    return a === b;
  }

  return { normalizar, extrairListaDeTexto, ingredientesCorrespondem, ehIngredienteBasico, removerAcentos };
})();
