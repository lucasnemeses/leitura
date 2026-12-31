# Especificação — Leitura

## 1. Visão geral

Aplicação desktop **local e privada** para acompanhar a leitura de livros, com usabilidade fluida semelhante à do Notion. As sessões são registradas em um calendário e o progresso de cada livro é calculado a partir delas. Os dados ficam em um arquivo SQLite armazenado em pasta local que pode ser sincronizada (por exemplo, com o Google Drive) para backup privado do usuário.

**Stack definida:** Tauri v2, React, TypeScript, shadcn/ui, TailwindCSS, SQLite e `emoji-picker-react`.

---

## 2. Requisitos funcionais

### RF01 — Cadastro de livros

O botão **"+ Novo livro"**, acima da tabela de livros, abre o modal **"Novo livro"** com os seguintes campos, todos obrigatórios:

| Campo | Tipo / comportamento |
| --- | --- |
| Título | Texto |
| Autor | Texto |
| Total de páginas | Número inteiro positivo (`> 0`) |
| Emoji | Botão que abre o seletor `emoji-picker-react` em modal sobreposto; ao escolher, o seletor fecha e o botão passa a exibir o emoji selecionado. Não é campo de texto livre e aceita apenas um emoji. |
| Cor | Botão que abre um modal de seleção de cor sobreposto; ao escolher, o modal fecha e o botão exibe um quadrado com a cor e o nome do token (ex.: `amber-400`). |

**Paleta permitida** (tokens Tailwind de intensidade 400): `red-400`, `orange-400`, `amber-400`, `yellow-400`, `lime-400`, `green-400`, `emerald-400`, `teal-400`, `cyan-400`, `sky-400`, `blue-400`, `indigo-400`, `violet-400`, `purple-400`, `fuchsia-400`, `pink-400`, `rose-400`, `slate-400`, `gray-400`. Cada cor é apresentada como um quadrado de bordas arredondadas com o respectivo fundo. Os nomes amigáveis das cores são traduzidos apenas na interface; o valor persistido continua sendo o token Tailwind.

**Ações do modal:** "Cancelar" e "Cadastrar".

- **Cadastrar**: valida todos os campos. Se houver campo ausente ou inválido, destaca-o com borda vermelha e mantém o modal aberto. Se tudo for válido, cria o livro, atualiza a tabela e fecha o modal.
- **Cancelar**, `Esc` ou clique fora: fecha sem criar o livro caso não haja alterações no formulário. Se houver alterações, exibe confirmação de descarte; o modal só fecha após a confirmação.
- **Atalho**: `Enter` em um campo de texto ou número submete o formulário, aplicando as mesmas validações.

**Validações:**

- Título e autor: obrigatórios e não vazios após `trim`.
- Total de páginas: inteiro `> 0`.
- Emoji: obrigatório, exatamente um emoji.
- Cor: obrigatória e pertencente à paleta permitida.

### RF02 — Registro de sessão de leitura

Ao clicar em um dia sem registro no calendário, abre o modal **"Leitura do dia DD/MM/YYYY (ddd)"**, referente ao dia clicado.

**Campos:**

- **Livro**: select pré-selecionado conforme RF02.1. Lista apenas livros com progresso `< 100%`.
- **Página inicial**: calculada automaticamente (`última página lida do livro + 1`; `1` se for a primeira sessão). É exibida como texto, não é editável.
- **Página final**: campo numérico inteiro obrigatório.

**Validações da página final:**

- Aceita apenas inteiros positivos (`> 0`), sem letras, sinais, caracteres especiais ou decimais.
- Deve ser `>=` página inicial.
- Deve ser `<=` total de páginas do livro (o progresso não pode ultrapassar 100%).

**Ações do modal:** "Cancelar" e "Salvar".

- **Salvar**: valida o campo; se inválido, marca a borda em vermelho e mantém o modal aberto. Se válido, cria a sessão no dia selecionado, recalcula o progresso do livro e fecha o modal.
- **Cancelar**, `Esc` ou clique fora: fecha sem criar sessão se não houver alterações; caso contrário, pede confirmação para descartar as alterações.
- **Atalho**: `Enter` no campo de página final submete o formulário, aplicando as mesmas validações.

**Regras de data:**

- Sessões podem ser registradas em datas passadas, presentes ou futuras, conforme o dia clicado.
- **Uma sessão por dia (regra global).** Um dia que já possua sessão abre o modal de detalhes (RF05), não o formulário de nova sessão.
- Não é permitido criar nem mover uma sessão para um dia já ocupado. A validação bloqueia o salvamento, destaca o campo de data em vermelho e exibe mensagem clara informando que já existe sessão naquele dia. Quando o componente de calendário permitir, dias ocupados também devem aparecer bloqueados na seleção.

**Sem livro elegível:** se não houver nenhum livro disponível para nova sessão (nenhum cadastrado ou todos concluídos), clicar em um dia abre o modal **"+ Novo livro"** (RF01) com um alerta no topo explicando que não há livro disponível. Após cadastrar o livro, abre-se o modal **"Leitura do dia DD/MM/YYYY (ddd)"** com o novo livro pré-selecionado.

#### RF02.1 — Pré-seleção do livro

A pré-seleção do campo **Livro** segue esta ordem:

1. Entre os livros com progresso `< 100%` que já possuem sessões, o de última sessão mais recente (último livro lido e ainda não concluído). Ex.: leu 20 páginas do "Livro 1", depois 30 do "Livro 2" e concluiu o "Livro 3" → pré-seleciona "Livro 2".
2. Se nenhum livro elegível tiver sessão e existir **exatamente um** livro sem sessões, pré-selecioná-lo.
3. Se houver **vários** livros sem sessões, pré-selecionar o de criação mais recente (`created_at`).
4. Se não houver livro elegível, seguir o fluxo descrito em RF02 (abrir "+ Novo livro").

### RF03 — Layout da tela

- O **header** contém dois botões de navegação entre telas (com estado ativo claramente marcado):
  1. **Visão mensal** (tela atual): tabela de livros + calendário.
  2. **Resumo do ano**: tela de visão geral do ano (RF07).
- Na **Visão mensal**, em desktop, a tela é dividida em dois painéis de mesmo tamanho, lado a lado: tabela de livros à esquerda e calendário à direita.
- Em telas pequenas/mobile, a Visão mensal empilha os painéis verticalmente: tabela acima, calendário abaixo.

### RF04 — Tabela de livros

- Utiliza o componente Data Table do shadcn/ui, com **rolagem interna**, sem rolar a página inteira nem retirar o calendário da tela.
- **Filtro**: exibe livros com pelo menos uma sessão no ano correspondente ao ano ativo do calendário; livros sem nenhuma sessão (não iniciados) aparecem **apenas no ano atual do dispositivo**.
- **Resumo rápido no cabeçalho** (ao lado de cada título de coluna, calculado sobre os livros exibidos no ano):
  - **Título**: quantidade de livros do ano (com sessão no ano + não iniciados, quando no ano atual).
  - **Autor**: quantidade de autores distintos (sem repetir; normalização de maiúsculas e espaços). Ex.: 6 livros, 5 de um autor e 1 de outro → `2`.
  - **Progresso**: soma das páginas lidas no ano sobre a soma dos totais ajustados ao ano, no formato `{páginas lidas}/{total}`.
- **Colunas** (larguras fixas de 45% / 25% / 30%, com `table-layout: fixed`):
  - Título (emoji + título). Títulos e autores longos são truncados com `ellipsis` (`...`) dentro da largura da coluna, sem expandir a tabela; o texto completo fica disponível no tooltip nativo ao passar o mouse. Livros que tiveram sessões em anos anteriores ao ano ativo exibem o ícone `Undo2` ao lado do título, com tooltip informando o ano de origem e a quantidade de páginas lidas antes daquele ano.
  - Autor
  - Progresso: barra na cor do livro, com percentual ajustado ao ano (`páginas lidas no ano / total ajustado ao ano * 100`) e o texto `páginas lidas no ano / total ajustado ao ano` abaixo (ex.: `278/569` em 2025 e `291/291` em 2026 para um livro de 569 páginas iniciado em 2025 e concluído em 2026).
- **Ordenação**:
  1. Primeiro, livros sem sessão, ordenados por `created_at` do mais antigo para o mais novo.
  2. Depois, livros com sessão, ordenados pela data da última sessão, da mais recente para a mais antiga.
- **Escopo dos detalhes e formulários**: o modal de detalhes do livro, a edição de livro, o formulário de sessão e a elegibilidade para novas sessões continuam usando os totais **globais** (todas as sessões do livro), independentemente do ano exibido na tabela.
- Cada linha é clicável e abre o modal de detalhes do livro, intitulado "Emoji + Título do livro", com ações **"Editar"** e **"Excluir"** e os seguintes dados:
  - Total de páginas
  - Total de páginas lidas
  - Barra de progresso (sem o texto `páginas lidas / total de páginas` abaixo)
  - Data da primeira leitura: `DD/MM/YYYY (ddd)` (ou `—` se não houver sessão)
  - Data da última leitura: `DD/MM/YYYY (ddd)` (ou `—` se não houver sessão)
  - Total de dias entre a primeira e a última leitura (ou `—` se não houver sessão)
  - Dias de leitura (quantidade de sessões)
- **Lista de leituras** (da mais recente para a mais antiga), no formato:

  ```text
  Leituras:
  Data: 28/11/2026 (sáb)
  Início e fim: 120 → 152
  Páginas lidas: 33
  -----------------------
  Data: 26/11/2026 (qui)
  Início e fim: 109 → 119
  Páginas lidas: 11
  ```

- **Edição de livro**: abre o formulário de livro preenchido (mesmos campos e validações de RF01), com botões "Cancelar" e "Salvar". Ao alterar o total de páginas, não é permitido definir valor menor que a última página já lida do livro.
- **Exclusão de livro**: exibe confirmação ("Excluir livro e todas as suas sessões de leitura?"). Ao confirmar, remove o livro e suas sessões em cascata.

### RF05 — Calendário de leituras

- Visão mensal em grade simples, com botões para navegar entre meses.
- Abre sempre no mês e ano atuais. A navegação entre meses/anos atualiza a tabela de livros conforme RF04.
- Cada dia com leitura exibe o emoji do livro, a quantidade de páginas lidas naquele dia e a cor do livro na mesma intensidade (`*-400`) usada na barra de progresso da tabela, com número de páginas em tom escuro da mesma família (`*-900`) para contraste em ambos os temas.
- **Hover** em um dia com leitura: tooltip com o título do livro.
- Clicar em dia sem leitura abre o formulário de nova sessão (RF02).
- Clicar em dia com leitura abre o modal de detalhes da sessão, intitulado "Emoji + Título do livro", com ações **"Editar"** e **"Excluir"** e os seguintes dados:
  - Data: `DD/MM/YYYY (ddd)`
  - Página inicial e página final
  - Páginas lidas na sessão
  - Progresso da sessão: `(páginas lidas na sessão / total de páginas do livro) * 100`
  - Progresso acumulado do livro até aquele dia: `(total de páginas lidas até a data / total de páginas do livro) * 100`
- **Edição de sessão**: abre o formulário de sessão preenchido; a data permanece a do dia clicado, e livro e página final podem ser alterados respeitando as validações de RF02. Qualquer tentativa de conflito de data bloqueia o salvamento, destaca o campo em vermelho e explica o motivo.
- **Exclusão de sessão**: exibe confirmação ("Excluir esta sessão de leitura?"). Ao confirmar, remove a sessão e recalcula o progresso do livro.

### RF06 — Interface

- Visual minimalista: fonte sem serifa, cores neutras, bastante espaço em branco.
- **Tema claro e escuro**: botão de alternância no header (ícone sol/lua), aplicado via classe `dark` no `<html>` e variáveis CSS HSL do shadcn/ui. Sem preferência salva, segue `prefers-color-scheme` do sistema; a escolha manual é persistida em `localStorage` (`leitura-theme`) e aplicada antes da renderização para evitar flash. O seletor de emojis segue o tema selecionado (via `colorScheme` e variáveis `--epr-*` mapeadas aos tokens do app).
- Responsivo para desktop (foco principal) e mobile básico.
- Modais utilizam o componente Dialog do shadcn/ui. Formulários têm rodapé com "Cancelar" e "Cadastrar"/"Salvar"; detalhes têm ações "Editar" e "Excluir".
- Os botões de alternância de tela no header (RF03) seguem o mesmo estilo neutro e indicam qual tela está ativa.

### RF07 — Resumo do ano de leitura

- Acessado pelo botão **"Resumo do ano"** no header (RF03); o botão **"Visão mensal"** retorna à tela de tabela + calendário.
- **Título e navegação de ano**:
  - O título exibe o ano do resumo em destaque (ex.: `2026`), inicializado com o ano ativo do calendário ao abrir a tela.
  - Controles próprios de ano (**anterior**, **Hoje** e **próximo**) alteram apenas o ano do resumo, **sem alterar o mês/ano do calendário** na Visão mensal.
- **Grid do ano**: logo abaixo do título, um grid contendo **todos os dias do ano** (365 dias; 366 em anos bissextos), em ordem cronológica de 1º de janeiro a 31 de dezembro.
  - Implementado com `display: grid`, com **18 colunas** (`grid-cols-[repeat(18,minmax(0,1fr))]`); a quantidade de colunas é ajustável por uma única propriedade de classe do grid.
  - Cada célula de dia com leitura segue o padrão visual dos dias do calendário (RF05): quadrado com cantos arredondados, exibindo o **emoji do livro**, a **quantidade de páginas lidas** naquele dia e a **cor do livro** na intensidade `*-400`.
  - **Não** exibe o número do dia nem cabeçalho de dias da semana; as células são preenchidas sequencialmente, linha a linha.
  - Dias sem leitura permanecem como um **quadrado vazio**, apenas com a borda (sem emoji, sem páginas e sem preenchimento da cor), sem ação de clique.
  - **Interação**: passar o mouse em uma célula com leitura exibe tooltip com o título do livro (e páginas lidas); clicar abre o modal de detalhes da sessão (RF05), reaproveitando "Editar" e "Excluir".
- **Indicador abaixo do grid**: relação entre **dias de leitura** e **total de dias do ano**, no formato `dias_de_leitura/total_de_dias_do_ano` (ex.: `152/365`, ou `152/366` em ano bissexto).
  - `dias_de_leitura` = quantidade de sessões registradas no ano (regra de uma sessão por dia, RF02).
  - `total_de_dias_do_ano` = 365 ou 366, conforme bissexto.
  - Logo abaixo, o total de páginas lidas no ano: soma de `(end_page - start_page + 1)` das sessões do ano, exibido como `{total} páginas lidas`.
  - Ainda abaixo, a quantidade de **livros lidos** e **autores lidos** no ano, exibidos como `{N} Livros` e `{N} Autores`, contando apenas livros distintos e autores distintos que tiveram sessão no ano (desconsiderando livros não iniciados).
- Os dados exibidos são os mesmos do calendário (sessões persistidas no SQLite), sem duplicação de armazenamento.
- **Copiar como imagem**: o botão localizado na div `.year-summary-print-button` gera uma imagem PNG da div `.year-summary-print` e a coloca na área de transferência do sistema, como se o usuário tivesse copiado um print.
  - A imagem contém **apenas** o conteúdo de `.year-summary-print` (título do ano, grid, relação `dias de leitura/total`, total de páginas lidas, quantidade de livros e quantidade de autores), no tema ativo, com os emojis coloridos do sistema e nitidez 2x — sem header, botões ou tooltips.
  - Não há alteração de layout na tela; o botão é inserido na div já reservada para ele.
  - A imagem segue o **tema ativo**: no tema escuro, usa o fundo e as cores do tema escuro; no tema claro, fundo branco e cores claras.
  - Funciona inteiramente localmente (sem APIs externas): usa `navigator.clipboard.write` com `ClipboardItem` e, caso o WebView2 não permita, um comando Tauri nativo grava o PNG no clipboard do sistema.

---

## 3. Requisitos não funcionais

### RNF01 — Privacidade e dados

- Nenhum dado é enviado a servidor próprio ou a APIs externas; não há login, rastreamento nem telemetria. O dataset de emojis e os glifos são locais (sem CDN).
- Os dados ficam em arquivo SQLite local, em pasta que pode ser sincronizada pelo Google Drive para backup privado do usuário.
- Para reduzir o risco de corrupção do SQLite em pasta sincronizada: `journal_mode=DELETE` e `synchronous=FULL` (sem WAL), com fechamento limpo da conexão.
- Ao fechar a janela normalmente, gerar um snapshot consistente do banco na mesma pasta — `reading-backup-YYYYMMDD-HHMMSS.db` — mantendo as **10 cópias mais recentes**. O disparo no fechamento é *best-effort* (pode não concluir em encerramento forçado).
- A pasta do banco é detectada automaticamente em `~/Meu Drive/leitura-backup` e equivalentes (`Google Drive`, `GoogleDrive`), incluindo outras unidades do Windows, com fallback para `~/Documentos/leitura-backup` e override opcional pela variável de ambiente `LEITURA_DB_DIR`.
- Uso recomendado em **um dispositivo por vez**, pois a sincronização simultânea pode gerar conflito de arquivos.

### RNF02 — Datas e fuso horário

- Datas de sessão são armazenadas como `YYYY-MM-DD` (data civil, sem hora).
- "Hoje", mês/ano atual e navegação do calendário usam o fuso horário local do dispositivo.
- A exibição no frontend usa `DD/MM/YYYY (ddd)`, com abreviação do dia da semana em pt-BR (`dom`, `seg`, `ter`, `qua`, `qui`, `sex`, `sáb`).
- Não converter para UTC para derivar a data local (evita deslocamento de dia).

---

## 4. Regras de negócio e modelo de dados

### Regras de cálculo

- `pages_read` de um livro = soma de `(end_page - start_page + 1)` de todas as suas sessões (calculado dinamicamente, não armazenado).
- `last_page_read` = `end_page` da sessão mais recente do livro, por data (calculado dinamicamente).
- `progress_percent` = `pages_read / total_pages * 100`, limitado a 100%.
- **Cálculo por ano (tabela de livros)**, para o ano ativo `Y`:
  - `year_pages_read` = soma de `(end_page - start_page + 1)` das sessões do livro com data em `Y`.
  - `pages_before_year` = soma de `(end_page - start_page + 1)` das sessões do livro com `date < Y-01-01`.
  - `year_total_pages` = `total_pages - pages_before_year` (páginas restantes a considerar em `Y`).
  - `year_progress_percent` = `year_pages_read / year_total_pages * 100`, limitado a 100%.
  - `carried_from_year` = menor ano de sessão do livro, quando anterior a `Y` (origem do ícone `Undo2`).
  - Exemplo (569 páginas, 278 lidas em 2025, 291 em 2026): `278/569` em 2025 e `291/291` em 2026.
- Os campos globais (`pages_read`, `progress_percent`, `last_page_read`), a elegibilidade para nova sessão e `getNextStartPage()` não sofrem recorte por ano.
- Progresso acumulado até uma data = soma de `(end_page - start_page + 1)` das sessões do livro com `date <= data_referencia`, limitado ao `total_pages`.

### Regras de integridade

- Apenas **1 sessão por dia** (global).
- `end_page >= start_page` e `end_page <= total_pages` do livro.
- `total_pages` do livro não pode ser reduzido para valor menor que a maior página final já registrada para ele.
- Exclusão de livro remove suas sessões em cascata.

### Modelo de dados (SQLite, nomes em inglês)

```sql
CREATE TABLE books (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  total_pages INTEGER NOT NULL CHECK (total_pages > 0),
  emoji TEXT NOT NULL,
  color TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE reading_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  date TEXT NOT NULL UNIQUE, -- YYYY-MM-DD; uma sessão por dia
  start_page INTEGER NOT NULL CHECK (start_page > 0),
  end_page INTEGER NOT NULL CHECK (end_page >= start_page),
  created_at TEXT NOT NULL
);

CREATE INDEX idx_reading_sessions_book_date ON reading_sessions(book_id, date);

CREATE TABLE meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
```

**Observações:**

- `color` armazena o token Tailwind permitido (ex.: `amber-400`); a tradução dos nomes das cores existe apenas na interface.
- As validações de limite superior (`end_page <= total_pages` e alteração de `total_pages`) são aplicadas na camada de aplicação, pois dependem do livro relacionado.
- `meta` registra o estado da migração inicial (chave `seed_v1`), garantindo que a importação ocorra uma única vez.

---

## 5. Migração inicial

- Na primeira execução, importar os dados de `seed.json` na raiz do projeto (migração idempotente, controlada por `meta.seed_v1`). O repositório público distribui o arquivo vazio (`{ "books": [] }`).
- O arquivo de origem deve usar chaves em inglês compatíveis com o modelo: `books`, `title`, `author`, `total_pages`, `emoji`, `color`, `reading_sessions`, `date`, `start_page`, `end_page`.
- Durante a migração, validar e normalizar:
  - cores para tokens Tailwind de intensidade 400 (ex.: `green` → `green-400`; nomes legados em português também são mapeados);
  - datas no formato `YYYY-MM-DD`;
  - ausência de sessões duplicadas por dia (regra de uma sessão por dia);
  - consistência de páginas (`start_page`, `end_page`, `total_pages`), bloqueando `end_page > total_pages`.
- Registros inválidos devem ser reportados no console (log/aviso), sem interromper a importação dos registros válidos.

