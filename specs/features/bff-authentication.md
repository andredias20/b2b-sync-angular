# Login e sessão BFF

## Comportamento

- `/login` apresenta formulário em português com usuário e senha; substitui colagem manual de JWT.
- BFF envia credenciais ao Spring em rede interna e guarda o access token no Redis privado do servidor. Cookie contém identificador opaco, nunca JWT.
- Login bem-sucedido regenera sessão e redireciona para `/`. Erro de credenciais e indisponibilidade têm mensagens distintas, sem expor dados internos.
- Login e logout exigem token CSRF e Origin idêntica à PUBLIC_ORIGIN. A consulta de operações é compartilhada entre usuários autenticados; ações administrativas e mutações continuam sujeitas às respectivas permissões.
- Logout invalida sessão e remove cookie. Expiração por inatividade, limite absoluto ou token expirado exige novo login.
- Perfil `demo` insere idempotentemente usuário `admin`, senha `admin`, identificador `demo-user`, com hash BCrypt. Fora desse perfil não há criação automática. Conta exclusivamente para teste com papel ADMIN explícito. Também provisiona demo/demo como VIEWER. Ambas têm troca de senha bloqueada; demais usuários podem alterar a própria senha. Ver [gestão de contas](account-management.md).
- Simulador usa credencial própria de ferramenta, emitida separadamente; o emissor não participa do login do navegador.

## Aceitação

1. Credenciais válidas criam cookie opaco HttpOnly; inválidas não autenticam.
2. JWT não aparece no HTML, cookie, bundle ou armazenamento do navegador.
3. Logout, sessão expirada ou cookie desconhecido impedem consulta protegida.
4. Origin incorreta e token CSRF ausente/inválido retornam 403.
5. Sessões de usuários distintos não compartilham tokens, CSRF ou estado de autenticação SSR. As operações gerenciais são intencionalmente compartilhadas.
6. Perfil demo permite login após reinício sem duplicar usuário; perfil padrão não cria conta.

Ver [sessões persistentes](persistent-sessions.md) e [decisão Redis](../../docs/decisions/redis-sessions.md) para TTL, persistência e disponibilidade.
