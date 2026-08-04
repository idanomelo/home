# IDGraph — PRD

## Original Problem
Sistema completo para gestão de empresa gráfica com relatórios imprimíveis e Dashboard com gráficos. Nome: IDGraph.

## Stack & Architecture
- Backend: FastAPI + MongoDB (motor) + JWT auth + bcrypt + Stripe
- Frontend: React 19 + Tailwind + shadcn/ui + Recharts + framer-motion + sonner
- Auth: JWT com Bearer token (localStorage) + cookies httpOnly

## User Personas
- **Administrador da gráfica** (idanomeloti@gmail.com): gerencia todo o sistema.
- **Operador**: cadastra pedidos, atualiza status de produção.

## Core Requirements (static)
- CRUD Clientes, Orçamentos, Pedidos/OS, Produção Kanban, Estoque, Financeiro, Relatórios com impressão.
- Dashboard com KPIs e gráficos (Recharts).
- Autenticação JWT.
- Pagamentos Stripe (Flow A, sandbox, BRL, DIY tax).

## Implementado (2026-02-04)
- [x] Auth JWT (login, register, me, logout) + admin seed
- [x] Clientes CRUD + busca
- [x] Orçamentos CRUD + status + conversão em Pedido
- [x] Pedidos/OS CRUD + status produção + status pagamento
- [x] Produção Kanban com drag & drop
- [x] Estoque CRUD + movimento entrada/saída + alerta estoque baixo
- [x] Financeiro (a receber/a pagar) + marcar pago
- [x] Dashboard com KPIs, faturamento 6 meses, produção por status, estoque baixo
- [x] Relatórios (Vendas, Produção, Financeiro, Estoque) com botão Imprimir PDF
- [x] Logo IDGraph CMYK
- [x] Stripe checkout para pedidos (Flow A sandbox, BRL) + webhook idempotente
- [x] Autorização por papel (RBAC):
  - Financeiro, Relatórios e Usuários exclusivos para admin
  - Operações críticas exigem confirmação por senha do admin (JWT 15 min)
  - Modal de confirmação global + interceptor Axios com retry automático
- [x] **Auditoria** completa: coleção `audit_logs` grava usuário/ação/detalhes/timestamp em cada operação crítica; página `/auditoria` (admin) com busca e filtros
- [x] **Bloqueio de conta**: 5 tentativas erradas em 15 min bloqueiam a conta por 30 min; endpoint `/api/users/locked` lista bloqueados e `/api/users/{id}/unlock` desbloqueia. Login retorna 423 quando bloqueado.
- [x] **Badge de sessão admin**: contador regressivo no sidebar enquanto a confirmação de 15 min está ativa, com botão para encerrar

## Backlog / Próximos
- P1: Emissão de recibos PDF por pedido
- P1: Filtros avançados nos relatórios (período, cliente)
- P2: Notas fiscais (integração)
- P2: Notificações por email (Resend)
- P2: Perfis/permissões (RBAC)
- P2: Ordem de serviço imprimível por pedido
