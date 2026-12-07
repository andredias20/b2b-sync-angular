# Tarefas de implementação

| Tarefa | Entrega | Critério de aceite |
| --- | --- | --- |
| 1. Cadastrar conexões e proteger rotas | API Spring Boot em Java 21, JWT e propriedade da conexão | Uma requisição sem JWT recebe 401. Um usuário só pode usar suas conexões. |
| 2. Receber eventos e conciliar repasses | Adaptador da loja simulada, persistência e consulta | Reentregas são idempotentes. Vendas pendentes, conciliadas e divergentes seguem os exemplos da [conciliação](features/payout-reconciliation.md). |
| 3. Consultar operações | Angular SSR, camada de servidor e página em português | O HTML autenticado mostra a visão gerencial compartilhada das operações. A interface diferencia consulta vazia, falha e ausência de autenticação. |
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

## Evolução da experiência

1. Entregar [interface, navegação e temas](features/application-experience.md), preservando BFF e SSR.
2. Definir contratos e implementar provisionamento administrativo em entrega posterior.
3. Especificar integração LDAP futura, sem cadastro público.

## Validação da experiência visual — 2026-12-07

- Build Angular de produção aprovado; aviso de orçamento de estilos do componente (5,71 kB, recomendação de 4 kB).
- Três testes de interface aprovados: login e senha visível, filtros combinados e navegação para conta, falha sem indicadores fictícios.
- Teste HTTP do BFF aprovado: tokens privados, CSRF, rotação, isolamento e expiração de sessão.
- Administração de usuários e LDAP permanecem planejados, sem endpoints ou menus fictícios nesta entrega.
- Validação visual em navegador não realizada nesta etapa.

## Gestão de contas — 2026-12-07

- Implementado [provisionamento e permissões](features/account-management.md): admin/admin ADMIN e demo/demo VIEWER exclusivos do perfil demo, migração de Admin preservando proprietário, criação de USER pelo administrador e troca da própria senha para contas não predefinidas.
- Backend: pacote Maven/Java 21 aprovado no Docker, incluindo testes de permissões, alteração de senha, seed, migração e ausência de seed no perfil padrão.
- Interface: 5 testes aprovados; BFF HTTP aprovado com validação de Origin/CSRF nas novas mutações e confirmação de senha.
- Deploy local b2b-sync-demo atualizado preservando volume. Login admin e demo e diferenças de formulário em Minha conta confirmados via HTTP pelo gateway.
- Build mantém aviso de orçamento de CSS do componente (5,85 kB).

## Busca e filtros expansíveis — 2026-12-07

- Botões Buscar e Filtros substituem campos sempre visíveis. Filtros combinam situação, plataforma e conexão; critérios mantidos ao recolher, com indicação ativa e limpeza acessível.
- Cinco testes de interface aprovados, incluindo expansão, manutenção de critérios ao recolher e limpeza. Build de produção aprovado (aviso de CSS: 6,40 kB).
- Frontend do deploy local atualizado.

## Painel de usuários e promoção — 2026-12-07

- Menu Usuários exclusivo para ADMIN com criação e listagem de DTOs públicos; promoção de USER para ADMIN mediante diálogo de confirmação. Contas predefinidas protegidas; permissão de trocar senha preservada após promoção.
- Notificação destacada e dispensável confirma criação/promoção; erros específicos e falha de listagem apresentados na interface.
- Backend: 8 testes aprovados no pacote Maven/Java 21 em Docker, incluindo autorização de listagem/promoção, idempotência e preservação da troca de senha.
- Angular: 7 testes aprovados. BFF HTTP aprovado com CSRF/Origin e redirecionamentos de gestão. Build aprovado, mantendo aviso de CSS do componente (7,12 kB).
- Deploy local atualizado preservando volume. Listagem de contas existentes confirmada para admin via gateway; painel indisponível ao demo. Nenhuma conta existente foi promovida durante a validação local.

## Modal de criação de usuários — 2026-12-07

- Botão Adicionar usuário abre modal com formulário e feedback no rodapé: check de sucesso ou erro específico. Envio assíncrono preserva contexto, bloqueia duplicação enquanto aguarda e limpa senha após 201.
- Lista carregada atualizada após criação confirmada; opção Criar outro reinicia o formulário.
- Angular: 9 testes aprovados, incluindo sucesso e duplicidade no modal. Build e BFF HTTP aprovados, incluindo resposta JSON e sessão/CSRF inválidos. Aviso de CSS: 7,53 kB.
- Deploy local atualizado. Botão/modal e resposta JSON 409 para conta existente confirmados via gateway, sem modificar a conta.

## Operações gerenciais compartilhadas — 2026-12-07

- Consulta de todas as operações para usuários autenticados, sem segmentação por usuário ou vendedor. Indicadores e filtros usam a mesma visão compartilhada. Autorização de ingestão e administração preservadas.
- Contratos e [decisão arquitetural](../docs/decisions/shared-operations-view.md) atualizados. Dados existentes preservados sem migração.
- Backend: 9 testes aprovados em Maven/Java 21 no Docker, incluindo mesma consulta para ADMIN/USER/VIEWER, proteção anônima e ingestão autorizada.
- Angular: 9 testes aprovados; build e teste HTTP do BFF aprovados. Aviso de CSS preexistente: 7,53 kB.
- Deploy local atualizado. HTML das operações idêntico para admin e demo, e ausente para visitante, confirmado via gateway.


## Sessões Redis e revisão final — 2026-12-07

- Sessões do BFF substituídas por Redis privado obrigatório, com volume AOF, expiração atômica, relógio centralizado e remoção compartilhada em rotação/logout. Sem fallback em memória; indisponibilidade responde 503.
- Cinco cenários HTTP com Redis real aprovados: segurança/rotação/inatividade; reinício de BFF/Redis, duas instâncias, indisponibilidade e logout concorrente; limite absoluto; limite do token; renovação por atividade e expiração após inatividade. Containers isolados descartados ao concluir.
- Nove testes Angular aprovados; build de produção aprovado, mantendo aviso de CSS de 7,53 kB. Configuração e código de sessões Redis ausentes do bundle do navegador. Backend não sofreu alterações nesta etapa; nove testes Spring já validados na entrega anterior.
- Deploy local atualizado preservando dados. Mesmos cookie e CSRF continuaram válidos após reinício do frontend e Redis, confirmado pelo gateway sem novo login.
- Adicionar Redis mudou o IP do frontend e revelou resolução estática no Nginx. Corrigida com DNS dinâmico do Docker para frontend/backend; configuração validada com nginx -t, rota pública e query string verificadas após atualização.
- Documentação consolidada revisada: contratos de sessão e conta, consulta compartilhada, redirecionamentos, preferências por navegador, requisitos dos testes e limites de persistência atualizados. Decisões originais identificam sua evolução. Histórico anterior preservado como evidência das versões testadas.
