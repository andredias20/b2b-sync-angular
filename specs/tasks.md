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
- A interface aceita um JWT de demonstração para iniciar a sessão por cookie HttpOnly. O gateway expõe o frontend e o caminho de webhooks. O cadastro para a demonstração pode ser feito pela rede interna.
