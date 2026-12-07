<img src="assets/icon.svg" width="64" height="64" alt="">

# b2b-sync-angular

Projeto demonstrativo de uma aplicação para centralizar operações de venda B2C realizadas em marketplaces e plataformas de e-commerce, conciliando os valores das vendas com os repasses a receber.

## Objetivo

Construir um projeto de portfólio que demonstre conhecimento em Angular e a aplicação de **Spec Driven Development**: definir o comportamento esperado e os critérios de aceitação antes da implementação, usando essas especificações para orientar o desenvolvimento e a validação.

## Escopo inicial previsto

- Centralizar informações de vendas originadas em diferentes plataformas.
- Relacionar valores de venda aos respectivos repasses previstos e recebidos.
- Evidenciar divergências para apoiar a conciliação financeira.

As integrações e regras de conciliação serão detalhadas nas especificações. Nesta etapa, o projeto tem finalidade demonstrativa.

## Arquitetura planejada

- **Frontend:** Angular com renderização no servidor (SSR).
- **Camada de servidor do frontend:** intermediar o acesso aos serviços internos, mantendo credenciais de integração e detalhes desses serviços fora do navegador.
- **Backend:** Spring Boot com Java 21, responsável pelas regras de negócio e pelo acesso aos dados.

### Acesso e segurança

O SSR participa da arquitetura de apresentação, mas não impede, por si só, chamadas externas às rotas da aplicação. Qualquer endpoint acessível pelo navegador também pode ser chamado por outros clientes.

A proteção será baseada em autenticação e autorização no servidor, com validação do acesso a cada recurso. Os serviços internos deverão ter acesso restrito na infraestrutura e ser consumidos pela camada de servidor, sem exposição direta à internet. Credenciais e tokens das plataformas integradas deverão permanecer no servidor.

CORS poderá limitar chamadas feitas por navegadores de outras origens, mas não substitui autenticação, autorização ou restrições de rede. O domínio de origem de uma requisição não será usado como garantia de acesso legítimo.

## Desenvolvimento orientado por especificações

O fluxo proposto para cada funcionalidade é:

1. Descrever o problema, os cenários de uso e as regras de negócio.
2. Definir os critérios de aceitação e os contratos necessários.
3. Implementar a funcionalidade conforme a especificação.
4. Validar o comportamento e registrar decisões relevantes.

## Demonstração local

Na raiz, copie `.env.example` para `.env` e preencha `JWT_SECRET` com um segredo gerado por `openssl rand -hex 32`. Nunca versione o `.env`. O exemplo ativa o perfil **demo**, que cria idempotentemente usuário **Admin** e senha **Admin**, exclusivamente para testes. Remova `demo` de `SPRING_PROFILES_ACTIVE` fora desse ambiente.

```sh
cp .env.example .env
# Edite JWT_SECRET no .env antes de continuar.
docker compose --env-file .env -f deploy/compose.yaml up --build -d --wait
export DEMO_TOKEN="$(docker compose --env-file .env -f deploy/compose.yaml run --rm -T token-issuer)"
docker compose --env-file .env -f deploy/compose.yaml run --rm --build simulator
```

Abra [localhost:4000/login](http://localhost:4000/login) e entre com Admin/Admin. Não é necessário copiar tokens para a interface. O emissor acima atende somente a ferramenta de simulação, separadamente do login. A venda DEMO-1001 deve aparecer conciliada, com venda de R$ 100,00 e repasse de R$ 90,00. Reexecutar o simulador verifica reentregas.

O BFF guarda JWTs em memória e entrega apenas cookie de sessão opaco ao navegador. Sessões expiram em 30 minutos de inatividade ou 8 horas no total e são perdidas no reinício do frontend. Esta versão usa uma instância; múltiplas réplicas exigem armazenamento compartilhado. HTTPS exige `SESSION_COOKIE_SECURE=true` e `PUBLIC_ORIGIN` correspondente à origem externa. Login e logout validam origem e token CSRF.

Java usa `application.properties` com variáveis de ambiente. Node carrega `.env` no diretório de execução, ou arquivo indicado por `ENV_FILE`; no Compose as variáveis são injetadas explicitamente. Para Node fora do Docker, ajuste BACKEND_URL ao endereço local e use `ENV_FILE` apontando para o arquivo da raiz. Não há configuração secreta no bundle Angular.

O gateway publica interface e webhooks; a API e o login do Spring ficam na rede interna. O volume preserva usuários e vendas. Para encerrar: `docker compose --env-file .env -f deploy/compose.yaml down`.

Consulte as [specs](specs/README.md), o [contrato de autenticação](specs/contracts/authentication.md) e a [decisão de BFF](docs/decisions/bff-session.md).

## Validação

- Backend: `cd app/backend && mvn test` (Java 21 e Maven).
- Interface: `cd app/frontend && npm ci && npm test -- --watch=false`.
- Sessão BFF por HTTP: `cd app/frontend && npm run test:bff` (build e backend simulado para testar cookie, CSRF, isolamento, logout e expiração).
