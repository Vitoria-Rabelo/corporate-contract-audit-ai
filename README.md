cat > README.md <<'EOF'
# Corporate Contract Audit AI

Plataforma de auditoria contratual corporativa desenvolvida para a **Trilha B — Full Stack Pleno** do Desafio Técnico de Engenharia & Arquitetura.

## Visão geral

O sistema permite investigar divergências entre medições operacionais, faturamento financeiro e condições contratuais vigentes, combinando cálculos determinísticos, rastreabilidade documental e inteligência artificial generativa com revisão humana.

## Funcionalidades

- Autenticação JWT.
- Controle de acesso baseado em papéis utilizando CASL.
- Isolamento de dados entre regionais.
- Consulta de contratos e exceções de auditoria.
- Timeline jurídica por competência.
- Resolução temporal de preços unitários.
- Cálculo determinístico de saldo contratual.
- Identificação idempotente de divergências financeiras.
- Decisão humana com feedback estruturado.
- Assistente contratual com streaming via SSE.
- Geração de minutas de notificação.
- Dashboard de indicadores regionais.
- Testes automatizados de backend e frontend.

## Stack tecnológica

| Camada | Tecnologias |
|---|---|
| Frontend | Next.js App Router, React, TypeScript e Tailwind CSS |
| Backend | NestJS e TypeScript |
| Banco de dados | PostgreSQL 16 |
| ORM | Prisma |
| Autenticação | JWT |
| Autorização | CASL |
| Inteligência artificial | Genkit e Vertex AI/Gemini |
| Comunicação | REST e Server-Sent Events |
| Testes | Jest, Supertest e Playwright |
| Infraestrutura local | Docker Compose |
| Gerenciamento do monorepo | npm Workspaces |

## Arquitetura

```mermaid
flowchart LR
    U[Usuário] --> F[Next.js App Router]
    F --> B[NestJS]
    B --> P[(PostgreSQL)]
    B --> R[Motor de auditoria]
    B --> A[Assistente contratual]
    A --> G[Gemini ou Mock]
    B -->|SSE| F
```

O frontend utiliza rotas intermediárias para comunicação autenticada com o backend. As regras de negócio, autorização, cálculos e operações de persistência são centralizadas no NestJS.

As tabelas corporativas especificadas no desafio são consideradas fontes imutáveis. Nesta implementação, os dados são representados por um cenário demonstrativo em um modelo de domínio próprio.

| Fonte especificada no desafio | Modelo de domínio |
|---|---|
| tb_contratos_mestre | Contract e ContractEvent |
| tb_itens_lpu_origem | ContractItemPrice |
| tb_medicoes_campo | Measurement |
| tb_faturas_sap | InvoiceMovement |
| tb_anexos_ged | Document |

A integração real com os sistemas corporativos de origem não foi implementada.

## Estrutura do projeto

```text
corporate-contract-audit-ai/
├── backend/
│   ├── prisma/
│   ├── src/
│   │   ├── auth/
│   │   ├── authorization/
│   │   ├── contracts/
│   │   ├── audit-exceptions/
│   │   ├── ai/
│   │   ├── prisma/
│   │   └── scripts/
│   └── test/
├── frontend/
│   ├── app/
│   ├── components/
│   ├── lib/
│   └── tests/e2e/
├── docker-compose.yml
├── .env.example
├── package.json
├── package-lock.json
├── README.md
├── DECISIONS.md
└── PROMPTS.md
```

## Pré-requisitos

- Git
- Node.js
- npm
- Docker
- Docker Compose

Ambiente utilizado durante o desenvolvimento:

- Node.js: v26.8.1
- npm: 11.19.0
- PostgreSQL: 16

## Instalação

### 1. Clonar o repositório

```bash
git clone https://github.com/Vitoria-Rabelo/corporate-contract-audit-ai.git
cd corporate-contract-audit-ai
```

### 2. Configurar as variáveis de ambiente

O projeto utiliza um único arquivo .env na raiz.

Para gerar as credenciais locais automaticamente:

```bash
node --input-type=module <<'NODE'
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const env = [
  'POSTGRES_USER=audit_user',
  'POSTGRES_PASSWORD=' + randomBytes(24).toString('hex'),
  'POSTGRES_DB=contract_audit',
  'POSTGRES_HOST=127.0.0.1',
  'POSTGRES_PORT=5433',
  'JWT_SECRET=' + randomBytes(32).toString('hex'),
  'DEMO_PASSWORD=' + randomBytes(8).toString('hex'),
  'AI_PROVIDER=mock',
  'AI_MOCK_LATENCY_MS=5500',
].join('\n') + '\n';

writeFileSync('.env', env, { flag: 'wx', mode: 0o600 });
NODE
```

O comando não sobrescreve um arquivo .env existente.

Credenciais reais não devem ser versionadas. O arquivo .env.example serve exclusivamente como referência.

### 3. Instalar as dependências

```bash
npm ci
```

### 4. Inicializar o PostgreSQL

```bash
docker compose up -d --wait
```

```bash
docker compose ps
```

### 5. Executar as migrations

```bash
cd backend

npx prisma migrate deploy --config ./prisma7.config.ts

npx prisma generate --config ./prisma7.config.ts

cd ..
```

### 6. Popular o banco de dados

```bash
npm run seed:demo --workspace=backend
```

O seed cria regionais, usuários, contratos, eventos contratuais, documentos, medições, movimentos financeiros e exceções demonstrativas.

O seed é destinado ao ambiente de desenvolvimento e não deve ser utilizado para redefinir decisões já registradas.

## Executar a aplicação

### Backend

Em um terminal:

```bash
npm run start:dev --workspace=backend
```

### Frontend

Em outro terminal:

```bash
npm run dev --workspace=frontend -- --port 3001
```

### Endereços locais

| Serviço | Endereço |
|---|---|
| Frontend | http://localhost:3001 |
| Backend | http://127.0.0.1:3000 |
| PostgreSQL | 127.0.0.1:5433 |

O frontend deve ser acessado por localhost devido à configuração de origem autorizada.

## Usuários demonstrativos

| E-mail | Perfil | Regional |
|---|---|---|
| auditor.ne@example.test | AUDITOR | Nordeste |
| admin.ne@example.test | ADMIN | Nordeste |
| readonly.ne@example.test | READ_ONLY | Nordeste |
| auditor.se@example.test | AUDITOR | Sudeste |

Todos utilizam a senha definida na variável DEMO_PASSWORD.

Para consultar a senha localmente:

```bash
node --env-file=.env -p 'process.env.DEMO_PASSWORD'
```

O perfil AUDITOR pode registrar decisões nas exceções da sua regional. READ_ONLY permite somente consulta. O perfil ADMIN possui permissões administrativas reservadas na política de autorização, embora um módulo completo de administração de usuários não integre esta entrega.

## Roteiro de demonstração

1. Efetuar login como auditor da regional Nordeste.
2. Consultar os indicadores no dashboard executivo.
3. Acessar o cockpit de auditoria.
4. Selecionar a exceção do contrato CTR-NE-001.
5. Verificar a timeline contratual e a competência do serviço.
6. Conferir a memória de cálculo e a cláusula vinculada.
7. Gerar uma minuta de notificação.
8. Observar o streaming sem bloqueio dos dados financeiros.
9. Abrir o formulário de rejeição e verificar os motivos estruturados.
10. Testar os perfis READ_ONLY e o auditor de outra regional.

### Cenário demonstrativo

| Informação | Valor |
|---|---:|
| Quantidade faturada | 200 |
| Preço unitário contratual | R$ 120,00 |
| Preço unitário cobrado | R$ 130,00 |
| Valor esperado | R$ 24.000,00 |
| Valor faturado | R$ 26.000,00 |
| Divergência | R$ 2.000,00 |

### Snapshot financeiro de referência em 22/12/2026

| Indicador | Valor |
|---|---:|
| Teto contratual vigente | R$ 125.000,00 |
| Faturamento bruto | R$ 36.000,00 |
| Estornos | R$ 1.000,00 |
| Faturamento líquido | R$ 35.000,00 |
| Saldo disponível | R$ 90.000,00 |

Os indicadores de pendências variam conforme as decisões registradas.

## Principais endpoints

| Método | Endpoint | Descrição |
|---|---|---|
| POST | /auth/login | Autenticação |
| GET | /auth/me | Usuário autenticado |
| GET | /contracts | Listagem regional de contratos |
| GET | /contracts/:id | Detalhes do contrato |
| GET | /contracts/:id/timeline | Resolução temporal |
| GET | /contracts/:id/financial | Snapshot financeiro |
| GET | /contracts/:id/unit-price | Resolução de preço unitário |
| GET | /audit-exceptions | Listagem de exceções |
| GET | /audit-exceptions/summary | Indicadores regionais |
| GET | /audit-exceptions/:id | Detalhes e histórico |
| POST | /audit-exceptions/contracts/:id/generate | Geração de exceções |
| POST | /audit-exceptions/:id/decisions | Decisão humana |
| POST | /contracts/:id/ask | Assistente contratual |

Os endpoints protegidos exigem autenticação JWT e aplicam as restrições de acesso por regional.

## Inteligência artificial

O sistema utiliza uma abstração de provedores que permite alternar entre o modo demonstrativo e a integração configurável com Vertex AI/Gemini.

### Modo demonstrativo

```dotenv
AI_PROVIDER=mock
AI_MOCK_LATENCY_MS=5500
```

O modo mock permite reproduzir o cenário sem credenciais externas.

A latência simulada permite verificar o comportamento da interface durante a geração de respostas. A apresentação progressiva utiliza Server-Sent Events.

O modo mock não representa uma chamada real ao Gemini nem streaming nativo de tokens.

A integração real com Vertex AI/Gemini requer configuração do projeto Google Cloud, autenticação e modelo compatível. Sua execução em nuvem ainda precisa ser validada.

### Governança

- Cálculos financeiros independentes da IA.
- Respostas estruturadas.
- Verificação de citações documentais.
- Identificação de evidências insuficientes.
- Revisão humana obrigatória.
- Nenhuma aprovação automática de exceções.
- Nenhum envio automático de notificações.

## Testes automatizados

### Backend

```bash
npm run test --workspace=backend
```

```bash
npm run test:e2e --workspace=backend
```

### Frontend

Instalar o Chromium:

```bash
npm exec --workspace=frontend -- playwright install chromium
```

Compilar o backend antes de iniciar os servidores, para disponibilizar a fixture local:

```bash
npm run build --workspace=backend
```

Com backend e frontend em execução:

```bash
npm run test:e2e --workspace=frontend
```

Os testes Playwright contemplam:

- Indicadores regionais.
- Geração de IA sem bloqueio das evidências.
- Feedback estruturado.
- Restrições do perfil READ_ONLY.
- Isolamento regional.

As fixtures de teste são destinadas exclusivamente ao ambiente local. Os resultados das suítes devem ser aferidos na versão efetivamente executada.

## Compilação

```bash
npm run build --workspace=backend
npm run build --workspace=frontend
```

### Simulação de produção local

Backend:

```bash
NODE_ENV=production npm run start:prod --workspace=backend
```

Frontend:

```bash
APP_ORIGIN=http://localhost:3001 \
BACKEND_URL=http://127.0.0.1:3000 \
npm run start --workspace=frontend -- --port 3001
```

Não execute simultaneamente servidores de desenvolvimento e produção nas mesmas portas.

## Preparação para deploy

Para eventual hospedagem, configure as variáveis de ambiente da plataforma.

Backend:

- PORT
- DATABASE_URL
- JWT_SECRET
- AI_PROVIDER

Frontend:

- APP_ORIGIN
- BACKEND_URL

A aplicação hospedada deve utilizar HTTPS, banco de dados isolado e preparação controlada dos dados demonstrativos.

O Docker Compose disponibilizado provisiona o PostgreSQL local. A hospedagem pública e sua validação constituem etapas adicionais.

## Limitações e evolução

A implementação prioriza a Trilha B — Full Stack Pleno.

A regra automatizada de auditoria concentra-se na divergência de preço unitário. Outras regras podem ser adicionadas utilizando as separações de domínio existentes.

A timeline representa o estado resolvido e o último evento aplicável à competência, sem reconstruir formalmente todas as versões documentais.

Integrações reais com SAP, Redis, BigQuery, mensageria distribuída, FinOps e observabilidade de produção constituem possibilidades de evolução.

## Documentação complementar

- [DECISIONS.md](DECISIONS.md): decisões arquiteturais.
- [PROMPTS.md](PROMPTS.md): transparência no uso de IA durante o desenvolvimento.

## Autora

**Vitória Rabelo**

Desenvolvido como solução para o Desafio Técnico de Engenharia & Arquitetura — Trilha B, Full Stack Pleno.
EOF