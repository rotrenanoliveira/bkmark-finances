# Changelog

Todas as mudanças notáveis deste projeto são documentadas neste arquivo.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/),
e este projeto adere ao [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [Não lançado]

## [0.2.0] - 2026-12-16

### Alterado

- Totais de fatura de cartão passam a ser líquidos: despesas somam e receitas/estornos no cartão subtraem (lista de cartões, fatura atual, detalhe, série histórica, variação percentual e ticket médio).

## [0.1.0] - 2026-12-09

### Adicionado

- Aplicação Next.js (App Router) de finanças pessoais: dashboard, transações, cartões, categorias, relatório por categoria, cofres (vaults) e configurações.
- Autenticação sem senha por código de acesso enviado por e-mail (Hermodr), com sessão em cookie e opção de sair de todos os dispositivos.
- Cadastro e gestão de cartões com dia de fechamento e vencimento, detalhe da fatura e atribuição de compras ao ciclo correto.
- Lançamentos de receita e despesa com categorias, filtros por período/tipo e histórico unificado.
- Cofres com meta, depósitos, saques, ajustes e histórico dedicado, separados do fluxo do dia a dia.
- Perfil (nome, moeda) e alternância de tema claro/escuro.
- Manifesto PWA e metadados de compartilhamento (Open Graph).
- Camada PostgreSQL com Drizzle ORM, migrações iniciais (`0000_init`, `0001` com `period_key` gerado em transações) e script de seed.
- Variáveis de ambiente documentadas em `.env.example`: `DATABASE_URL`, `HERMODR_URL`, `HERMODR_APP_NAME`, `SESSION_TTL_DAYS`, `ACCESS_CODE_TTL_MINUTES`, `SEED_USER_EMAIL`, `SEED_USER_NAME`.
- `docker-compose` para PostgreSQL local.
