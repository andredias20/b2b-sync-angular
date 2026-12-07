# Especificações do B2B Sync

O sistema centraliza vendas B2C de marketplaces e lojas virtuais para que o usuário acompanhe quanto espera receber, quanto recebeu e quais vendas precisam de conferência.

| Funcionalidade | Contrato relacionado |
| --- | --- |
| [Receber operações por conexão](features/sales-ingestion.md) | [Entrada de webhooks](contracts/webhook.md) |
| [Conciliar vendas e repasses](features/payout-reconciliation.md) | [Consulta pela aplicação](contracts/frontend-api.md) |
| [Consultar operações na interface](features/operations-view.md) | [Consulta pela aplicação](contracts/frontend-api.md) |
| [Executar o ambiente integrado](features/integrated-environment.md) | [Entrada de webhooks](contracts/webhook.md) e [consulta pela aplicação](contracts/frontend-api.md) |

A implementação está organizada em `app/frontend`, `app/backend`, `deploy/` e `simulators/fake-ecommerce/`. As decisões de arquitetura estão registradas em `docs/decisions/`. Os nomes de arquivos, classes, métodos e configurações seguem o inglês. A documentação e a interface usam português por padrão.

O [plano de tarefas](tasks.md) detalha as entregas e o contrato da demonstração.

## Base de configuração e autenticação

- [Configuração por ambiente](features/environment-configuration.md).
- [Login e sessão BFF](features/bff-authentication.md).
- [Contrato de autenticação](contracts/authentication.md).
- [Decisão BFF original](../docs/decisions/bff-session.md).
- [Sessões persistentes no Redis](features/persistent-sessions.md) e [decisão arquitetural](../docs/decisions/redis-sessions.md).

## Experiência e gestão

- [Visão consolidada do produto](../spec-handwritten.md).
- [Interface, navegação e temas](features/application-experience.md).
- [Contas, permissões e provisionamento](features/account-management.md).
- [Permissões de conta](../docs/decisions/account-permissions.md).
- [Operações gerenciais compartilhadas](../docs/decisions/shared-operations-view.md).
