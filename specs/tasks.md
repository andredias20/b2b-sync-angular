# Tarefas de implementação

| Tarefa | Entrega | Critério de aceite |
| --- | --- | --- |
| 1. Cadastrar conexões e proteger rotas | API Spring Boot em Java 21, JWT e propriedade da conexão | Uma requisição sem JWT recebe 401. Um usuário só pode usar suas conexões. |
| 2. Receber eventos e conciliar repasses | Adaptador da loja simulada, persistência e consulta | Reentregas são idempotentes. Vendas pendentes, conciliadas e divergentes seguem os exemplos da [conciliação](features/payout-reconciliation.md). |
| 3. Consultar operações | Angular SSR, camada de servidor e página em português | O HTML autenticado mostra as operações do usuário. A interface diferencia consulta vazia, falha e ausência de autenticação. |
| 4. Executar a demonstração | Dockerfiles, Compose, emissor local de JWT e simulador | O usuário cadastra uma conexão, envia venda e repasse e consulta o resultado pela entrada pública. |
| 5. Validar a integração | Conferência dos contratos e execução do fluxo | Verificar autenticação, isolamento, reentrega e valores exibidos. Registrar os comandos reproduzíveis. |

As tarefas 1 e 2 compartilham o backend. As tarefas 3 e 4 podem avançar em paralelo pelo contrato abaixo. A tarefa 5 depende das anteriores.

## Contrato da demonstração

- O backend usa a porta 8080. O servidor Angular usa a porta 4000 e lê `BACKEND_URL`.
- O backend valida JWT HS256 com `JWT_SECRET` (texto UTF-8 com pelo menos 32 bytes), expiração e identificador do usuário em `sub`. O emissor local serve à demonstração.
- O cadastro usa `POST /api/connections` com `{"id":"demo","platform":"fake-ecommerce"}`. A consulta `GET /api/operations` devolve um array de objetos com `connectionId`, `platform`, `saleReference`, `saleAmount`, `expectedAmount`, `receivedAmount` e `status` (`PENDING`, `MATCHED` ou `DIVERGENT`). Os valores são números em reais. O recebido pendente é nulo.
- O webhook recebe `eventId`, `type` (`SALE` ou `PAYOUT`) e `saleReference`. A venda inclui `saleAmount` e `expectedAmount`. O repasse inclui `receivedAmount`.
- A interface usa login via BFF com sessão opaca; ver [autenticação](contracts/authentication.md). O gateway expõe o frontend e o caminho de webhooks. O cadastro para a demonstração pode ser feito pela rede interna.

## Histórico da validação anterior ao BFF

Os resultados abaixo documentam o fluxo antigo e não validam o login atual.

### Resultados da validação de integração

Executado em 2026-12-03 no checkout `b2b-sync-angular`, usando o projeto Compose ativo `b2b-spec-check` e `deploy/compose.yaml`:

- `token-issuer` emitiu JWT sem imprimir o token no terminal; o valor foi mantido em `/tmp/b2b-sync-check/token.out`.
- Duas execuções consecutivas do serviço `simulator` retornaram `SALE enviado (204)` e `PAYOUT enviado (204)`.
- `GET http://localhost:4000/` anônimo respondeu 200; `POST /session` com o campo `token` respondeu 303 e criou cookie de sessão.
- Com o cookie, `GET /` retornou tabela com uma linha de dados: `DEMO-1001`, `Conciliada`, venda de R$ 100,00, previsto e recebido de R$ 90,00. O cabeçalho da tabela é a segunda linha `<tr>`; total de linhas `<tr>`: duas.
- Do container `frontend`, `fetch('http://backend:8080/api/operations')` sem JWT respondeu 401. O 404 no gateway para `/api/operations` é esperado, pois 4000 atende interface e webhooks.
- O projeto Compose `b2b-spec-check` foi encerrado com `docker compose ... down`.

## Evolução BFF

- Configuração por ambiente: [spec](features/environment-configuration.md).
- Login e sessão: [spec](features/bff-authentication.md) e [contrato](contracts/authentication.md).
- Login local substitui colagem de token; emissor JWT permanece exclusivo da simulação.

## Validação do BFF — 2026-12-07

- Backend: 5 testes Maven/Java 21 aprovados, incluindo login, BCrypt, seed demo idempotente e ausência de criação no perfil padrão.
- Angular: build de produção e 2 testes de interface aprovados.
- `npm run test:bff`: teste HTTP aprovado para CSRF/origem, credenciais inválidas, cookie opaco, rotação de sessão, isolamento, logout, expiração e ausência de token no HTML.
- Compose isolado: build dos serviços, login Admin/Admin, execução do simulador, venda DEMO-1001 conciliada e logout aprovados. Ambiente temporário encerrado após validação.
