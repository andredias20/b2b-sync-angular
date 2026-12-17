# Configuração e estrutura do ambiente

Estrutura: `app/frontend/`, `app/backend/`, `deploy/`, `simulators/fake-ecommerce/`, `specs/features/`, `specs/contracts/` e `docs/decisions/`. Dockerfile junto a cada aplicação; Compose e gateway em deploy.

- Backend centraliza propriedades em application.properties com placeholders de ambiente. Segredo JWT obrigatório, sem default.
- Node/BFF lê variáveis em runtime; carrega `.env` do diretório de execução ou ENV_FILE explícito. Navegador não lê `.env` nem recebe BACKEND_URL/segredos.
- Compose recebe `--env-file .env` na raiz e mapeia as variáveis explicitamente para os serviços. URLs internas podem mudar sem recompilar Angular.
- `.env.example` é o catálogo; `.env` e `.local/prompts/` ficam fora do Git.
- PUBLIC_ORIGIN corresponde à origem externa exata; SESSION_COOKIE_SECURE=true em HTTPS. HTTP é exclusivo do desenvolvimento local.
- Conta demo exige SPRING_PROFILES_ACTIVE=demo explicitamente. Sem esse perfil não criar contas predefinidas.

Aceitação: build de ambos os serviços via Compose; configuração sem editar código; startup falha quando variáveis obrigatórias faltam; segredos não aparecem no bundle ou HTML. Demonstração serve frontend e webhooks, sem publicar portas internas do Spring.

- REDIS_URL é obrigatório no BFF em runtime, nunca no build Angular. Compose usa redis://redis:6379 por padrão; Redis fica privado, com healthcheck e volume redis-data. O build não inicia conexão Redis.

- Nginx usa resolução dinâmica pelo DNS do Docker (127.0.0.11, cache de 5 segundos) para frontend e backend; recriar containers com novos IPs não deve exigir editar endereços ou reiniciar o gateway. Caminhos, query strings e Host público são preservados.
