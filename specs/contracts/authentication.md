# Contrato de autenticação

## Público: BFF

- `GET /login` e `GET /`: HTML SSR com formulário e token CSRF quando anônimo; operações quando autenticado.
- `POST /login`: form-urlencoded `username`, `password`, `csrf`; Origin deve coincidir com PUBLIC_ORIGIN. Sucesso: 303 para `/` com cookie de sessão regenerado. Credenciais inválidas: 303 para `/login?invalid=1`; indisponibilidade: `/login?unavailable=1`; CSRF/origem inválida: 403.
- `POST /logout`: campo `csrf` e mesma validação de origem. Invalida sessão, apaga cookie e responde 303 para `/login`.
- Cookie `session` em HTTP local; `__Host-session` com Secure em HTTPS; HttpOnly, SameSite=Lax, Path=/, sem Domain.

## Interno: Spring Boot

- `POST /auth/login`, JSON `{"username":"admin","password":"admin"}`. Resposta 200: `{"accessToken":"<JWT>","expiresIn":28800}`; inválidas: 401. Esse endpoint não exige JWT prévio e não é publicado pelo gateway.
- `GET /api/operations`: Bearer JWT inserido pelo BFF. JWT ausente/inválido/expirado: 401. Consulta compartilhada de todas as operações para usuários autenticados; sem filtro pelo `sub`. Autorização de ingestão por conexão permanece independente.
- O JWT usa HS256 e segredo de pelo menos 32 bytes; nunca é resposta de um endpoint público do BFF.
