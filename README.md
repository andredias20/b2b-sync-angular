<img src="assets/icon.svg" width="64" height="64" alt="">

# B2B Sync

Aplicação demonstrativa para conciliar vendas B2C de marketplaces e lojas virtuais. A interface reúne o valor de cada venda, o repasse previsto pela plataforma e o valor recebido para identificar operações pendentes ou divergentes.

**Angular 21 com SSR · Node.js · Spring Boot · Java 21 · H2 · Docker Compose**

## Como funciona a conciliação

Uma venda de **R$ 100,00** pode ter um repasse previsto de **R$ 90,00**. O sistema compara o recebimento com essa previsão. A diferença entre o valor bruto da venda e o repasse previsto, por si só, não indica divergência.

| Repasse previsto | Repasse recebido | Resultado |
| --- | --- | --- |
| R$ 90,00 | Aguardando confirmação | Pendente |
| R$ 90,00 | R$ 90,00 | Conciliada |
| R$ 90,00 | R$ 85,00 | Divergente, com R$ 5,00 a menos |

O vínculo entre venda e repasse usa a conexão de origem e a referência da venda. Assim, duas lojas podem usar a mesma referência sem misturar recebimentos.

O [escopo atual](specs/features/payout-reconciliation.md) considera um repasse final por venda. Cálculo de tarifas, repasses parciais ou agrupados e estornos ficam fora da demonstração.

## Demonstração local

Instale Docker com Compose v2 e OpenSSL. Execute os comandos na raiz do repositório.

### 1. Configure o ambiente

Na primeira execução, crie o arquivo de configuração e gere um segredo local.

```sh
cp .env.example .env
openssl rand -hex 32
```

Cole o valor gerado em `JWT_SECRET` no arquivo `.env`. Se já tiver um `.env`, preserve o arquivo e confira as variáveis com base no [modelo](.env.example).

> **Atenção**
>
> Nunca versione o `.env`. O perfil `demo` cria a conta local com usuário e senha `Admin`. Fora da demonstração, remova `demo` de `SPRING_PROFILES_ACTIVE` e use um banco separado.

### 2. Inicie os serviços

```sh
docker compose --env-file .env -f deploy/compose.yaml up --build -d --wait
```

### 3. Simule uma venda e um repasse

O simulador usa um token próprio, independente do login na interface. Execute os dois comandos no mesmo terminal.

```sh
export DEMO_TOKEN="$(docker compose --env-file .env -f deploy/compose.yaml run --rm -T token-issuer)"
docker compose --env-file .env -f deploy/compose.yaml run --rm --build simulator
```

### 4. Confira o resultado

Acesse [localhost:4000/login](http://localhost:4000/login) com o usuário **Admin** e a senha **Admin**. A venda **DEMO-1001** deve aparecer conciliada, com valor bruto de **R$ 100,00** e repasse de **R$ 90,00**.

Execute o simulador novamente para verificar se a reentrega dos eventos preserva uma única venda.

### 5. Encerre a demonstração

```sh
unset DEMO_TOKEN
docker compose --env-file .env -f deploy/compose.yaml down
```

O volume `backend-data` mantém usuários e vendas entre execuções. As sessões terminam quando o servidor do frontend reinicia.

## Arquitetura

O Nginx publica a aplicação e os webhooks na porta local `4000`. A API de consulta e o login do Spring ficam na rede interna do Compose.

```text
Navegador ──► Nginx ──► Angular SSR + BFF (Node.js) ──► Spring Boot ──► H2
Simulador ──► Nginx ──► Webhooks ──────────────────────► Spring Boot
```

| Diretório | Responsabilidade |
| --- | --- |
| [app/frontend](app/frontend/) | Interface Angular, renderização no servidor e gestão de sessões pelo Backend for Frontend (BFF) |
| [app/backend](app/backend/) | Autenticação, autorização, processamento de eventos, conciliação e persistência |
| [deploy](deploy/) | Orquestração dos serviços, roteamento e emissão de tokens para o simulador |
| [simulators/fake-ecommerce](simulators/fake-ecommerce/) | Simulação de uma plataforma de e-commerce e reentrega de eventos |

### Sessão e segurança

- O Spring autentica o usuário e verifica as permissões de acesso aos recursos. SSR e CORS não substituem esses controles.
- O BFF mantém os JWTs em memória. O navegador recebe um cookie com identificador opaco de sessão. Login e logout validam a origem e o token CSRF.
- Por padrão, a sessão expira após 30 minutos de inatividade ou 8 horas de duração total, o que ocorrer primeiro. A demonstração usa uma instância do BFF. Múltiplas réplicas exigem armazenamento compartilhado de sessões.

### Configuração por ambiente

O Compose injeta as variáveis nos serviços. O Spring as lê por meio de `application.properties`. Fora do Docker, o Node.js carrega o `.env` do diretório de execução ou o arquivo indicado por `ENV_FILE`.

| Cenário | Ajuste |
| --- | --- |
| Alterar a porta local | Atualize `DEMO_PORT` e inclua a nova porta em `PUBLIC_ORIGIN`. |
| Executar o BFF fora do Docker | Aponte `ENV_FILE` para o `.env` da raiz e ajuste `BACKEND_URL` para o endereço acessível do Spring. |
| Usar HTTPS | Defina `SESSION_COOKIE_SECURE=true` e configure `PUBLIC_ORIGIN` com a origem externa da aplicação. |

## Testes

Execute cada bloco a partir da raiz do repositório.

**Backend** · Java 21 e Maven

```sh
cd app/backend
mvn test
```

**Interface e BFF** · Node.js 22 e npm

```sh
cd app/frontend
npm ci
npm test -- --watch=false
npm run test:bff
```

O comando `test:bff` compila a aplicação e usa um backend simulado para verificar por HTTP o cookie de sessão, a proteção CSRF, o isolamento entre sessões, o logout e a expiração.

## Desenvolvimento orientado por especificações

Este projeto de portfólio adota *Spec-Driven Development*. Cada funcionalidade começa com cenários de uso, contratos e critérios de aceitação que orientam a implementação e os testes.

- [Especificações](specs/README.md) e [plano de tarefas](specs/tasks.md)
- [Contrato de webhooks](specs/contracts/webhook.md) e [API de consulta](specs/contracts/frontend-api.md)
- [Contrato de autenticação](specs/contracts/authentication.md) e [configuração por ambiente](specs/features/environment-configuration.md)
- [Decisão de arquitetura sobre sessões no BFF](docs/decisions/bff-session.md)
