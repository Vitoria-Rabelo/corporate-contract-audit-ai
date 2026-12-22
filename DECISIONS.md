cat > DECISIONS.md <<'EOF'
# Decisões de Arquitetura

Corporate Contract Audit AI — Trilha B | Full Stack Pleno

## 1. Organização e persistência

Adotei um monorepo com npm Workspaces, separando o frontend Next.js do backend NestJS. Essa organização facilita o gerenciamento das dependências e mantém as responsabilidades de cada aplicação bem definidas.

O PostgreSQL e o Prisma constituem uma camada própria de persistência. As cinco tabelas corporativas especificadas no desafio são consideradas fontes imutáveis, representadas nesta implementação por dados sintéticos.

## 2. Segurança e isolamento regional

A autenticação utiliza JWT, enquanto a autorização emprega CASL e os perfis ADMIN, AUDITOR e READ_ONLY.

O isolamento regional é aplicado diretamente nas consultas ao banco de dados, evitando depender exclusivamente das verificações realizadas pelo frontend.

O Next.js mantém a sessão em cookie HttpOnly, com configuração segura em produção. A origem autorizada das operações é definida por APP_ORIGIN.

## 3. Auditoria determinística

Os eventos contratuais são persistidos separadamente dos contratos, permitindo a resolução temporal conforme a competência do serviço.

A resolução de preços considera o início de vigência mais recente entre os registros aplicáveis. Situações ambíguas são encaminhadas para revisão.

Os cálculos financeiros utilizam valores decimais, considerando o teto contratual, aditivos financeiros, faturamentos e estornos.

A geração de divergências de preço unitário utiliza uma chave de origem única por contrato, prevenindo duplicidades.

A separação das regras temporais e financeiras permite a evolução gradual de regras específicas por categoria.

## 4. Concorrência e decisão humana

As decisões são persistidas mediante transações no PostgreSQL.

A atualização condicionada ao estado PENDING impede que decisões concorrentes sobrescrevam uma decisão já registrada.

O histórico associa a decisão ao usuário responsável. Rejeições exigem motivos estruturados e observações obrigatórias para a categoria OTHER.

## 5. Inteligência artificial e governança

O assistente utiliza uma abstração de provedores, com implementação demonstrativa e integração configurável com Vertex AI/Gemini por meio do Genkit.

A saída estruturada é validada, incluindo a correspondência literal das citações com os documentos fornecidos.

Os cálculos financeiros permanecem independentes da inteligência artificial. A aprovação de exceções e a utilização das minutas dependem de revisão humana.

Server-Sent Events permitem a apresentação progressiva das respostas, simulando a latência de aproximadamente 5,5 segundos sem bloquear os dados financeiros.

## 6. Experiência do usuário

O cockpit apresenta a timeline contratual, a memória de cálculo, as evidências jurídicas e o assistente no mesmo contexto de investigação.

O dashboard executivo possibilita acompanhar indicadores regionais e priorizar divergências financeiras.

A identidade visual foi desenvolvida com foco em acessibilidade, clareza e consistência.

## 7. Escopo e limitações

A implementação prioriza os requisitos da Trilha B.

A auditoria automatizada concentra-se na divergência de preço unitário. A integração real com fontes corporativas e a inclusão de outras regras representam oportunidades de evolução.

A timeline apresenta o estado resolvido e o último evento aplicável, sem materializar todas as versões documentais.

A integração real com Gemini e o deploy público exigem validação adicional.

A estratégia de testes utiliza Jest, Supertest e Playwright. Fixtures temporárias permitem testar decisões sem modificar o histórico demonstrativo existente.
EOF