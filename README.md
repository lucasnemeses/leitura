# Leitura

Aplicação desktop **local e privada** para acompanhar a leitura de livros. Registre uma sessão por dia no calendário, acompanhe o progresso de cada livro e mantenha seus dados em SQLite, sem servidor, login ou telemetria. O backup é feito por cópias do banco na mesma pasta, que pode ser sincronizada com o Google Drive.

## Funcionalidades

- **Livros**: cadastro, edição e exclusão com título, autor, total de páginas, emoji (seletor `emoji-picker-react` em português) e cor (paleta Tailwind, intensidade 400).
- **Sessões de leitura**: no máximo uma por dia; a página inicial é calculada automaticamente a partir da última página lida e a página final é validada contra o total de páginas do livro.
- **Calendário mensal**: navegação entre meses, com emoji, cor e páginas lidas em cada dia com registro; tooltip com o título do livro ao passar o mouse.
- **Resumo do ano**: tela alternativa no header com um grid de todos os dias do ano (emoji, páginas e cor do livro nos dias com leitura), a relação `dias de leitura / dias do ano`, o total de páginas lidas e a quantidade de livros e autores lidos no ano; navegação própria de ano, tooltip e detalhes da sessão ao clicar. Botão para copiar o resumo como imagem para a área de transferência.
- **Tabela de livros**: mostra os livros com sessão no ano ativo do calendário e, apenas no ano atual, os livros ainda não iniciados (do mais antigo ao mais recente). Cabeçalhos trazem a quantidade de livros, autores distintos e páginas lidas/total do ano; o progresso é recortado ao ano (livros vindos de anos anteriores exibem o ícone `Undo2`), enquanto detalhes e formulários mantêm os totais globais.
- **Detalhes e histórico**: progresso, primeira/última leitura, dias de leitura e lista de sessões de cada livro; detalhes e edição de sessões individuais.
- **Tema claro e escuro**: alternância no header, com preferência salva localmente; sem preferência, segue o tema do sistema. O seletor de emojis acompanha o tema ativo.
- **Privacidade**: dados exclusivamente locais — sem conta, sem rastreamento e sem chamadas a APIs externas (o dataset de emojis e os glifos são locais).

## Stack

| Camada | Tecnologia |
| --- | --- |
| Desktop | Tauri v2 + Rust (`tauri-plugin-sql`, `rusqlite`) |
| Interface | React 18, TypeScript, Vite, TailwindCSS, shadcn/ui (Radix UI) |
| Banco | SQLite |
| Emojis | `emoji-picker-react` v5 (`emojis-pt` embutido, sem CDN) |

## Pré-requisitos

- **Node.js >= 18** (recomendado 20+)
- **Rust / Cargo** — https://rustup.rs
- Dependências de sistema do Tauri v2:
  - **Windows**: Microsoft C++ Build Tools e WebView2 (já incluído no Windows 11)
  - **Linux**: `webkit2gtk-4.1`, `libayatana-appindicator3-dev`, `librsvg2-dev`, `patchelf`
  - **macOS**: Xcode Command Line Tools

Guia oficial: https://v2.tauri.app/start/prerequisites/

## Como executar

```bash
npm install
npm run tauri dev
```

Gerar o instalador/executável de produção:

```bash
npm run tauri build
```

Compilar apenas o frontend:

```bash
npm run build
```

## Dados e backup

### Onde fica o banco

O arquivo `reading.db` é criado automaticamente na primeira execução. O app resolve a pasta nesta ordem de prioridade:

1. `LEITURA_DB_DIR` — variável de ambiente, quando definida com um caminho absoluto.
2. `~/Meu Drive/leitura-backup`, `~/Google Drive/leitura-backup`, `~/GoogleDrive/leitura-backup`.
3. `<unidade>:\Meu Drive\leitura-backup` (e variantes `Google Drive` / `GoogleDrive`) — varre as unidades do Windows, útil quando o Google Drive for Desktop monta o disco em outra letra, como `G:\`.
4. `~/Documentos/leitura-backup` (`Documents/leitura-backup` em sistemas em inglês) — fallback.

Ao detectar uma pasta do Drive pela primeira vez, o app copia `reading.db` e os backups existentes do fallback para a nova pasta, sem apagar os arquivos antigos.

### Como o backup acontece

- Ao fechar a janela normalmente, o app gera um snapshot consistente do SQLite na **mesma pasta** do banco: `reading-backup-YYYYMMDD-HHMMSS.db`.
- São mantidas as **10 cópias mais recentes**; as mais antigas são removidas automaticamente.
- O SQLite usa `journal_mode=DELETE` e `synchronous=FULL` (sem WAL) para reduzir o risco de corrupção em pastas sincronizadas.
- Para que as cópias cheguem à nuvem, mantenha a pasta sincronizada com o **Google Drive for Desktop em modo espelhado / disponível offline** (não "Transmitir arquivos").
- O disparo no fechamento é *best-effort*: se o processo for encerrado à força ou o sistema desligar, o último snapshot pode não ser gerado. Prefira fechar pela janela.
- **Use o app em um dispositivo por vez.** A sincronização simultânea de duas instâncias pode gerar conflito e corromper o banco.

### Como restaurar

Com o app fechado, copie o arquivo `reading-backup-...db` desejado sobre `reading.db` na pasta do banco (guarde uma cópia do atual antes) e abra o app novamente.

## Importar dados próprios

O repositório público começa vazio: `seed.json`, na raiz, contém `{ "books": [] }`. Esse arquivo é **embutido no bundle durante o build** e importado apenas quando o banco ainda não foi inicializado. Para começar com um histórico próprio, substitua `seed.json` **antes** de compilar/executar o app, usando o formato:

```json
{
  "books": [
    {
      "title": "Título",
      "author": "Autor",
      "total_pages": 300,
      "emoji": "📖",
      "color": "green-400",
      "reading_sessions": [
        { "date": "2026-01-01", "start_page": 1, "end_page": 30 }
      ]
    }
  ]
}
```

- Cores aceitas: `red-400`, `orange-400`, `amber-400`, `yellow-400`, `lime-400`, `green-400`, `emerald-400`, `teal-400`, `cyan-400`, `sky-400`, `blue-400`, `indigo-400`, `violet-400`, `purple-400`, `fuchsia-400`, `pink-400`, `rose-400`, `slate-400`, `gray-400`. Nomes de cores em português ou sem o sufixo `-400` são normalizados para o token correspondente durante a migração.
- A importação é idempotente e ignora sessões com datas duplicadas ou páginas inválidas, registrando avisos no console sem interromper os demais registros.

## Identificador da aplicação

Antes de gerar builds próprios para distribuição, ajuste `identifier` em `src-tauri/tauri.conf.json` para um domínio seu, por exemplo `io.github.<seu-usuario>.leitura`.

## Especificação

A especificação funcional e as regras de negócio estão em [`spec.md`](./spec.md).

## Licença

[MIT](./LICENSE)
