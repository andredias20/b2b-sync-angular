# Visão gerencial compartilhada de operações

## Decisão

As operações de venda são dados gerenciais compartilhados por todos os usuários autenticados desta instalação. GET /api/operations consulta todas as operações, sem filtrar pelo usuário proprietário da conexão. ADMIN, USER e VIEWER recebem a mesma visão de vendas, totais e conciliação. Não há segmentação por vendedor nesta etapa.

Autenticação, sessão BFF e administração de contas continuam individuais. VIEWER permanece sem permissão de mutações de negócio. Credenciais de integração continuam autorizadas pela conexão/proprietário ao receber eventos; compartilhar a consulta não autoriza enviar eventos a outra conexão. Não é necessário migrar vendas ou remover ownerId: o campo permanece associado à autorização de ingestão, não à visibilidade gerencial.

## Escopo

Esta instalação representa um espaço de negócio compartilhado. Não existe atualmente modelo de empresas/tenants; eventual hospedagem de empresas independentes exigirá definir escopo por empresa, não reutilizar o isolamento por usuário como substituto.

## Consequências

Contas novas e demo visualizam as mesmas operações das demais contas. A ausência de autenticação continua retornando 401 na API e nunca inclui operações no HTML anônimo. O isolamento entre sessões protege credenciais e preferências individuais, sem esconder vendas gerenciais.
