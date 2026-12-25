# Workspace

Meu app pessoal de produtividade e organização. Feito por mim, para mim — com as ferramentas e fluxos que fazem sentido no meu dia a dia.

## Sobre

Este é um projeto pessoal que centraliza ferramentas de organização que uso no trabalho e na vida pessoal. A ideia é ter um espaço único onde consigo gerenciar lembretes, registrar atividades de apoio, organizar ideias em quadros visuais e manter o hábito de revisão semanal.

## Tech Stack

- **React 18** + **TypeScript** — base da aplicação
- **Vite** — build tool e dev server
- **Tailwind CSS** + **shadcn/ui** (estilo New York, base Zinc) — estilização e componentes de UI
- **TanStack Query** — estado do servidor (cache, requisições, mutações otimistas)
- **Zustand** — estado de UI local (data selecionada, filtros, quadro ativo)
- **React Router DOM v7** — roteamento SPA
- **React Hook Form** + **Zod** — formulários e validação
- **Tiptap** — editor de texto rico
- **Sonner** — notificações (toasts) de erro
- **DOMPurify** — sanitização de HTML rico antes de renderizar
- **date-fns** — utilitários de data
- **Lucide React** — ícones
- **Jest** + **Testing Library** — testes
- **ESLint** + **Prettier** — qualidade de código

## Funcionalidades

### Lembretes (Calendário)
Visão mensal com calendário interativo, sidebar de atividades do dia selecionado com painel redimensionável, criação/edição de atividades com recorrência, prioridade, notas e anexos.

### Card de Apoio
Registro de atividades de apoio (data, descrição, duração, observação, anexos) com geração de texto formatado para copiar direto no Kanban do trabalho. Inclui preview do texto, download de anexos e finalização do card.

### Quadros
Canvas freeform com post-its arrastáveis e redimensionáveis, pan/zoom, colar texto/imagem com Ctrl+V, filtros e múltiplos quadros com nomes editáveis.

### Weekly Review
Sistema de revisão semanal com histórico de reviews anteriores, edição com editor rich text (Tiptap) e lock de reviews finalizadas.

## Estrutura do Projeto

```
src/
├── app/              # Router (rotas lazy), layout, autenticação, providers
├── components/       # Componentes compartilhados + shadcn/ui (ui/)
│   └── rich-text/    # Editor Tiptap e renderização segura de HTML
├── features/         # Módulos por funcionalidade
│   ├── board-module/ # Quadros (canvas, post-its, filtros)
│   ├── calendar/     # Lembretes e calendário
│   ├── routine/      # Card de apoio
│   └── weekly-review/# Revisão semanal
├── hooks/            # Hooks genéricos (useNow, useResizablePanel)
├── lib/              # Cliente da API, env, erros, sanitização, queryClient
├── styles/           # Estilos globais e tokens de tema (dark-only)
└── test-utils/       # Helpers de teste
```

Cada feature segue a mesma estrutura interna:
```
feature/
├── api/          # Chamadas HTTP e chaves de cache (query keys)
├── components/   # Componentes da feature
├── hooks/        # Queries/mutations (TanStack Query) e store de UI (Zustand)
├── pages/        # Páginas/rotas
├── tests/        # Testes
└── types/        # Tipos e schemas (Zod)
```

### Convenções

- **Dados do servidor** ficam no TanStack Query (`hooks/use<Feature>.ts`); o Zustand guarda só estado de UI.
- **Erros de API** viram toast automaticamente (`lib/queryClient.ts`). Mutations que mostram o erro no próprio formulário usam `meta: { silent: true }`.
- **Sessão**: `lib/api.ts` renova o token em uma única requisição compartilhada (o backend revoga todos os tokens se um refresh token for reutilizado) e avisa o app via `onSessionExpired` — nunca recarrega a página.
- **Tema**: apenas dark. Use os tokens semânticos (`bg-background`, `text-muted-foreground`, `text-destructive`, `text-success`…) em vez de cores fixas (`zinc-*`, `red-*`).

## Configuração local

Copie `.env.development.example` para `.env.development` (ignorado pelo git) e preencha `VITE_DEV_EMAIL`/`VITE_DEV_PASSWORD` para login automático em `npm run dev`.

## Scripts

```bash
npm run dev        # Dev server (Vite)
npm run build      # Build de produção (tsc + vite build)
npm run lint       # Lint com ESLint
npm run format     # Formata com Prettier
npm run test       # Roda testes com Jest
npm run preview    # Preview do build
```

## Implementações Futuras

- [ ] Notificações e alertas para lembretes
- [ ] Pomodoro timer integrado ?
- [ ] Dashboard com métricas e resumos da semana
- [ ] PWA (Progressive Web App) para acesso offline e atalho na home
- [ ] Habit Tracker 

