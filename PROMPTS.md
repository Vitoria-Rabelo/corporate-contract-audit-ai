cat > PROMPTS.md <<'EOF'
# Utilização de Inteligência Artificial

**Projeto:** Corporate Contract Audit AI

**Desenvolvedora:** Vitória Rabelo

**Ferramenta:** ChatGPT Pro

## Contextualização

A inteligência artificial foi utilizada como ferramenta de apoio ao desenvolvimento, contribuindo com discussões técnicas, sugestões de implementação, geração de código, resolução de problemas e revisão de soluções.

As decisões de escopo, organização do projeto, integração das funcionalidades e validação dos resultados foram conduzidas durante o desenvolvimento no ambiente local.

## Principais prompts

| Área | Direcionamento |
|---|---|
| Arquitetura | Avaliar alternativas de organização de um monorepo utilizando NestJS e Next.js. |
| Persistência | Auxiliar na modelagem temporal dos contratos e configuração do Prisma com PostgreSQL. |
| Segurança | Avaliar estratégias de autorização com CASL e isolamento regional. |
| Regras de negócio | Discutir a resolução temporal de preços, cálculos financeiros e concorrência nas decisões. |
| Inteligência artificial | Auxiliar na integração do Genkit com Gemini, saída estruturada e streaming. |
| Qualidade | Sugerir cenários de teste e auxiliar no diagnóstico de erros de implementação. |

Os direcionamentos acima representam uma síntese das principais interações realizadas durante o desenvolvimento.

## Decisões e ajustes realizados

- Priorização dos requisitos.
- Organização do monorepo e centralização das variáveis de ambiente.
- Adoção do perfil READ_ONLY.
- Revisão do modelo de dados e das migrations.
- Validação das regras financeiras e temporais.
- Definição da identidade visual e inclusão do dashboard executivo.
- Revisão das permissões e do isolamento regional.
- Correção de problemas identificados durante a compilação e execução dos testes.
- Ajustes na configuração de autenticação e comunicação entre os serviços.

## Validação

As sugestões foram analisadas e integradas de forma incremental, utilizando testes automatizados, consultas às APIs, compilação TypeScript e verificações manuais da interface.

A inteligência artificial não substitui a validação técnica das soluções implementadas. Os cálculos financeiros permanecem determinísticos e as decisões de auditoria dependem de aprovação humana.
EOF