# Contas e permissões

- Somente no perfil `demo`, provisionar `admin/admin` (ADMIN) e `demo/demo` (VIEWER). Seed idempotente, senhas BCrypt. Migrar a antiga conta `Admin` para `admin`, preservando userId e vínculos.
- ADMIN acessa todas as funcionalidades disponíveis, incluindo criação de usuários; a visão gerencial de operações é compartilhada. VIEWER consulta todas as operações e suas preferências, sem criar usuários, conexões ou enviar eventos. USER consulta todas as operações e usa integrações próprias, sem administrar usuários.
- Novos usuários são criados pelo administrador com papel USER e senha inicial de 8 a 72 bytes UTF-8. Nomes reservados admin/demo não podem ser provisionados pela API.
- Somente as duas contas predefinidas têm troca de senha bloqueada. Todas as demais podem trocar a própria senha informando a atual e confirmando a nova. Menu Minha conta explica explicitamente a permissão. Não existe cadastro público.
- Backend consulta permissões persistidas em cada requisição administrativa. Tokens e hashes nunca chegam ao Angular. BFF exige sessão, Origin e CSRF em todas as mutações.
- Login diferencia falha de credenciais de indisponibilidade. Troca bem-sucedida exige novo login na sessão atual; outras sessões seguem seus limites existentes.

## Contratos internos

- GET /api/account: username, role e passwordChangeAllowed da conta autenticada (403 para identidade de ferramenta sem conta).
- POST /api/users: ADMIN; username e password; cria USER (201), conflito (409), campos inválidos (400), acesso negado (403).
- POST /api/account/password: currentPassword e newPassword; sucesso 204, atual incorreta 400, conta predefinida 403.
- BFF POST /account/password: formulário CSRF com currentPassword, newPassword e confirmPassword; confirmação deve coincidir. Sucesso encerra a sessão e responde 303 para /login?passwordChanged=1; falha retorna a /?view=account com código de resultado limitado.
- BFF POST /account/users: formulário CSRF; envio convencional responde 303 para /?view=users com código de resultado limitado. O modal solicita JSON conforme contrato abaixo. GET autenticado carrega perfil público pelo endpoint interno.

## Aceitação

Testar seed idempotente e migração, papéis, negação de mutações ao demo, criação exclusiva por admin, bloqueio de senha nas contas predefinidas e alteração com senha atual válida para USER. Perfil padrão continua sem seed. LDAP permanece futuro.

## Painel administrativo e confirmação

- Menu Usuários exclusivo de ADMIN, com lista de todas as contas (nome, perfil e permissão de troca de senha), criação e promoção de USER para ADMIN.
- GET /api/users: ADMIN, lista DTOs públicos ordenados por username; nunca serializar entidades ou hashes.
- POST /api/users/promote: ADMIN; username de USER existente; 204 após promoção, 404 inexistente, 403 para conta predefinida ou solicitante sem permissão. ADMIN já promovido retorna 204 idempotente. Sem rebaixamento nesta entrega.
- BFF POST /account/promote exige Origin, sessão e CSRF, encaminha apenas username ao Spring e retorna ao painel. Lista carregada exclusivamente para ADMIN; falha de carregamento tem estado explícito.
- Antes da promoção, diálogo identifica o usuário e explica o acesso à administração. Cancelar não altera a conta.
- Criação e promoção bem-sucedidas exibem confirmação destacada, dispensável por botão, e lista atualizada. Erros usam mensagens próprias. Usuários promovidos mantêm permissão de alterar a própria senha.

## Modal de criação

- Botão Adicionar usuário abre diálogo nativo com nome e senha inicial; formulário deixa de ocupar o painel permanentemente.
- Envio assíncrono mantém o modal aberto, bloqueia reenvio enquanto aguarda e mostra no rodapé check de sucesso ou indicador de falha com mensagem específica (duplicado, inválido, acesso/sessão e indisponibilidade).
- Confirmar sucesso somente após 201 do backend via BFF. Atualizar lista carregada e limpar senha após sucesso. Fechar/Cancelar não envia; permitir criar outro após sucesso.
- POST /account/users com Accept application/json retorna apenas {result} e status: 201 created, 409 duplicate, 400 invalid, 403 forbidden, 401 session (sem autenticação local), 403 session (sessão/CSRF inválido), 401 unavailable (token rejeitado pelo backend) ou 503 unavailable (backend/Redis indisponível). Origem inválida retorna 403 com o mesmo código session. Preserva sessão, Origin e CSRF. Formulários convencionais continuam com redirecionamento. Nenhum dado de senha no feedback ou SSR.
