# BFF com sessão no servidor

Adotamos o servidor Node do Angular SSR como BFF e Spring Boot Java 21 como backend interno. Angular é responsável pela apresentação e Spring pelas regras de negócio e autorização por recurso.

O navegador recebe apenas um identificador aleatório em cookie HttpOnly, SameSite=Lax, Path=/ e sem Domain. Em HTTPS usar Secure e prefixo __Host-. O BFF mantém JWT em memória por sessão, encaminhando-o apenas a destinos fixos internos. Não há refresh token: expiração exige novo login.

Sessões em memória são uma escolha de demonstração com uma instância: reinício encerra logins e múltiplas réplicas exigem armazenamento compartilhado. O identificador é trocado no login; expiração por inatividade de 30 minutos e absoluta de 8 horas são configuráveis. Logout remove a sessão. Cookie CSRF não é necessário: token CSRF da sessão acompanha o formulário e é validado com a origem pública configurada.

Login local no Spring foi escolhido para a conta de demonstração; não é uma integração OAuth/OIDC com Auth0. “Alf Zero” foi interpretado como possível referência à Auth0. Um provedor externo exigiria nova decisão de arquitetura.

SSR sozinho não protege endpoints. Backend fica em rede interna, JWT é validado por requisição e recursos são filtrados pelo usuário. Webhooks têm entrada independente e exigem autenticação da integração; connectionId não é credencial. Respostas SSR autenticadas usam private/no-store. Segredos e tokens nunca são transferidos ao cliente.

### Referências da pesquisa

- [Auth0 — Backend for Frontend](https://auth0.com/blog/the-backend-for-frontend-pattern-bff/): separação entre sessão do navegador e tokens no servidor.
- [Auth0 — Equívocos sobre BFF](https://auth0.com/blog/things-developers-get-wrong-about-the-backend-for-frontend-pattern/): responsabilidades do intermediário e sessão.
- [Spring Security — CSRF](https://docs.spring.io/spring-security/reference/servlet/exploits/csrf.html): proteção de operações autenticadas por cookie.
- [Spring Boot — Externalized Configuration](https://docs.spring.io/spring-boot/reference/features/external-config.html): properties e configuração por ambiente.
- [Node.js — Environment variables](https://nodejs.org/api/environment_variables.html): variáveis de processo e arquivos `.env`.
- [Angular — SSR](https://angular.dev/guide/ssr) e [build environments](https://angular.dev/tools/cli/environments): distinção entre configuração do servidor e do navegador.

A proposta de login local no Spring segue a separação de responsabilidades do BFF, mas não implementa OAuth/OIDC nem exige Auth0. Caso um provedor OIDC seja escolhido depois, revisar o fluxo para Authorization Code com PKCE no BFF.
