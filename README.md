# TEM&FAZ

**Você tem os ingredientes. A gente encontra a receita.**

Tem&Faz é uma plataforma web (mobile-first, mas responsiva) que recebe os
ingredientes que você já tem em casa e busca, em uma base local de receitas,
as opções que você consegue preparar — priorizando receitas simples e
econômicas, pensadas especialmente para quem está no "fim do mês" com pouca
coisa na despensa.

> ⚠️ **Aviso importante e honesto sobre a base de receitas**
> O projeto foi desenhado para comportar milhares de receitas, mas a base
> incluída aqui tem **69 receitas reais e coerentes**, escritas à mão e
> revisadas, cobrindo todas as categorias pedidas (almoço, massas, café da
> manhã, lanches, bolos, doces, sobremesas, frango, carnes, peixes, batatas,
> arroz, receitas rápidas e — com destaque — receitas econômicas e de fim de
> mês). Gerar 20.000 receitas coerentes, com modo de preparo correto e
> quantidades sensatas, não é algo que se faz de forma confiável em uma única
> geração automática sem virar "receita falsa só para bater número" — o que o
> pedido original explicitamente pediu para evitar. A arquitetura (formato do
> JSON, algoritmo de busca, normalização de ingredientes) já está pronta para
> receber milhares de receitas adicionais; veja a seção
> [Como adicionar novas receitas](#como-adicionar-novas-receitas).

---

## Como funciona

1. A pessoa digita os ingredientes que tem em casa (ou envia uma foto e
   **descreve** o que aparece nela — a foto não é analisada por nenhuma IA,
   ela só melhora a experiência visual; quem identifica os ingredientes é a
   descrição digitada).
2. Ao tocar em **"Gerar minha receita"**, aparece uma animação de
   carregamento de ~3 segundos (proposital, para dar uma sensação de busca
   "inteligente").
3. O algoritmo local (`js/search.js`) compara os ingredientes informados com
   a base de receitas (`data/recipes.json`), calcula uma **porcentagem de
   compatibilidade** e mostra a melhor combinação, outras opções próximas e,
   quando faltar pouco, sugestões de "com mais 1 ingrediente você faz".
4. É possível favoritar receitas, ver o histórico de receitas vistas,
   compartilhar e copiar — tudo salvo **localmente no dispositivo**
   (`localStorage`), sem conta e sem servidor.

**Não há IA externa, backend, banco de dados ou API paga envolvida.** Tudo
roda como um site estático, incluindo offline depois da primeira visita
(graças ao Service Worker).

---

## Estrutura do projeto

```
temefaz/
├── index.html              # todas as telas do app (início, resultado, detalhe, favoritas, histórico)
├── manifest.json            # configuração do PWA (ícone, nome, cores)
├── service-worker.js        # cache do app shell + base de receitas para uso offline
├── README.md
├── css/
│   └── style.css            # todo o visual (mobile-first)
├── js/
│   ├── app.js                # inicialização + registro do service worker
│   ├── normalize.js           # normalização e sinônimos de ingredientes
│   ├── search.js              # algoritmo de busca e pontuação de compatibilidade
│   ├── recipes.js             # carregamento da base local de receitas
│   ├── favorites.js           # favoritos e histórico (localStorage)
│   └── ui.js                  # toda a interação de tela
├── data/
│   └── recipes.json           # base local de receitas
└── assets/
    └── icons/                 # ícones do PWA (SVG)
```

---

## Como executar localmente

Como o app usa `fetch()` para carregar `data/recipes.json`, ele precisa ser
servido por um servidor HTTP local (abrir o `index.html` direto com
`file://` não funciona por causa da política de segurança do navegador).

Qualquer servidor estático simples resolve, por exemplo:

```bash
cd temefaz
python3 -m http.server 8080
# depois acesse http://localhost:8080
```

ou, com Node.js:

```bash
npx serve temefaz
```

---

## Como publicar no GitHub Pages

1. Crie um repositório no GitHub e envie o conteúdo desta pasta (`temefaz/`)
   para a raiz do repositório (ou para uma pasta, ajustando os caminhos se
   necessário — todos os caminhos do projeto já são relativos).
2. No repositório, vá em **Settings → Pages**.
3. Em **Source**, selecione a branch (ex.: `main`) e a pasta `/ (root)`.
4. Salve. Em alguns minutos o GitHub fornecerá uma URL pública
   (`https://seu-usuario.github.io/seu-repositorio/`).
5. Pronto — o Tem&Faz estará no ar, sem nenhuma infraestrutura além do
   próprio GitHub.

Não é necessário configurar build, variáveis de ambiente ou segredos: o
projeto não usa nenhuma chave de API.

---

## Como adicionar novas receitas

Toda receita segue este formato dentro de `data/recipes.json` (chave
`"receitas"`, uma lista de objetos):

```json
{
  "id": 70,
  "nome": "Nome da receita",
  "categoria": "Almoço",
  "ingredientes": ["arroz", "ovo", "cebola"],
  "ingredientes_opcionais": ["cheiro-verde"],
  "modo_de_preparo": [
    { "titulo": "Refogue", "texto": "Refogue a cebola em um fio de óleo." }
  ],
  "tempo_preparo": 10,
  "tempo_cozimento": 15,
  "temperatura_forno": null,
  "rendimento": "2 porções",
  "dificuldade": "fácil",
  "tags": ["econômica", "poucos ingredientes", "fim do mês"]
}
```

Regras:
- `id` deve ser único (número inteiro).
- `ingredientes` são os itens obrigatórios; `ingredientes_opcionais` somam
  pontos extras na busca mas não bloqueiam o resultado.
- Use `tags` como `"econômica"`, `"poucos ingredientes"`, `"fim do mês"`,
  `"rápida"` e `"receita de aproveitamento"` para que a receita apareça nas
  seções especiais da tela inicial e nas sugestões alternativas.
- `temperatura_forno` deve ser `null` quando a receita não usa forno.

Para gerar um lote grande de receitas, o script Python usado para criar a
base inicial (que não faz parte da publicação, mas pode servir de modelo)
segue o padrão: uma função `add(nome, categoria, ingredientes, opcionais,
modo, prep, cozimento, forno, rendimento, dificuldade, tags)` que grava tudo
em `data/recipes.json`. Basta reaproveitar esse padrão — escrevendo receitas
reais, uma a uma ou por categoria — para escalar a base ao longo do tempo,
sem depender de geração automática não supervisionada.

---

## Como o algoritmo de busca funciona

Arquivo: `js/search.js` (apoiado por `js/normalize.js`).

1. **Normalização** (`normalize.js`): cada ingrediente digitado (ou da base
   de receitas) é convertido para minúsculas, sem acentos, sem qualificadores
   de preparo ("picado", "ralado", "cozido"...), no singular, e passa por um
   dicionário de sinônimos (`"tomates"`, `"tomate fresco"` → `"tomate"`).
2. **Correspondência**: dois ingredientes normalizados "batem" se forem
   iguais ou se um contiver todas as palavras do outro (`"queijo"` bate com
   `"queijo ralado"`).
3. **Pontuação**: ingredientes obrigatórios valem até 90 pontos
   (proporcional ao quanto o usuário possui), ingredientes opcionais somam
   até 10 pontos extras, e há um pequeno bônus para receitas marcadas como
   econômicas/poucos ingredientes/fim do mês quando o usuário informou 4
   ingredientes ou menos — priorizando quem "tem pouca coisa em casa".
4. **Ordenação**: as receitas são ordenadas da maior para a menor
   compatibilidade.
5. **Alternativas**: quando não há nenhuma receita com pelo menos um
   ingrediente batendo, o sistema busca receitas que faltem só 1 ingrediente
   e receitas de poucos ingredientes, para nunca mostrar uma tela vazia.

Tudo roda no navegador, sem chamadas de rede além do carregamento inicial
dos arquivos do próprio site.

---

## Como alterar o design

Todo o visual está em `css/style.css`, organizado por seções comentadas. As
cores, raios de borda e sombras estão centralizados como variáveis CSS no
topo do arquivo (`:root { --cor-primaria: ...; }`), então trocar a paleta ou
os arredondamentos é uma alteração pontual nessas variáveis.

---

## Testes manuais recomendados antes de publicar

- Busca com 1 ingrediente e com vários ingredientes.
- Ingrediente faltando (receita aparece como "quase completa").
- Receitas econômicas / poucos ingredientes / fim do mês.
- Upload de foto → preview → descrição → ingredientes adicionados.
- Botão "Gerar minha receita" → carregamento (~3s) → resultado.
- Favoritar, ver em "Favoritas", desfavoritar.
- Histórico de receitas recentes.
- Compartilhar (nativo no celular) e copiar receita.
- Instalar como PWA e testar modo offline (recarregar sem internet).
- Testar em tela de celular pequena e em desktop.
- Publicar no GitHub Pages e conferir se todos os caminhos carregam
  corretamente (o projeto usa apenas caminhos relativos).

---

## O que este projeto **não** faz (por decisão de arquitetura)

- Não analisa fotos com inteligência artificial — a foto é só visual, quem
  identifica os ingredientes é a descrição digitada pela pessoa.
- Não depende de nenhum servidor, banco de dados ou API externa paga.
- Não guarda nenhum dado em nuvem — favoritos e histórico ficam só no
  navegador da pessoa.
