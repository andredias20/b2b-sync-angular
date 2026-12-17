<img src="assets/icon.svg" width="64" height="64" alt="Ícone do B2B Sync">

# B2B Sync

Visão gerencial de vendas e conciliação de repasses de marketplaces e lojas virtuais, com **Angular SSR, BFF e Spring Boot**.

Projeto de portfólio desenvolvido com **Spec Driven Development**: comportamento e contratos documentados antes da implementação, com critérios de aceitação e testes reproduzíveis.

[Especificação consolidada](spec-handwritten.md) · [Specs e contratos](specs/README.md) · [Decisões de arquitetura](docs/decisions/) · [Histórico de validação](specs/tasks.md)

## Funcionalidades

- Consulta compartilhada de vendas para todos os usuários autenticados.
- Conciliação de repasses: pendentes, conciliados e divergentes, com recebimento idempotente de eventos.
- Indicadores financeiros, tabela de operações, busca e filtros expansíveis por situação, plataforma e conexão.
- Interface responsiva em português, com CSS próprio, sem Tailwind, e temas automático, claro e escuro.
- Login por sessão BFF persistente no Redis, preferências de conta e alteração da própria senha.
- Painel administrativo para listar contas, criar usuários em modal com feedback e promover usuários a administrador.
- Ambiente Docker Compose com gateway, persistência e simulador de e-commerce.

## Como funciona a conciliação

Uma venda de **R$ 100,00** pode ter um repasse previsto de **R$ 90,00**. O sistema compara o recebimento com essa previsão. A diferença entre o valor bruto da venda e o repasse previsto, por si só, não indica divergência.

| Repasse previsto | Repasse recebido | Resultado |
| --- | --- | --- |
| R$ 90,00 | Aguardando confirmação | Pendente |
| R$ 90,00 | R$ 90,00 | Conciliada |
| R$ 90,00 | R$ 85,00 | Divergente, com R$ 5,00 a menos |

O vínculo entre venda e repasse usa a conexão de origem e a referência da venda. Assim, duas lojas podem usar a mesma referência sem misturar recebimentos.

O [escopo atual](specs/features/payout-reconciliation.md) considera um repasse final por venda. Cálculo de tarifas, repasses parciais ou agrupados e estornos ficam fora da demonstração.

## Arquitetura

| Camada | Implementação | Responsabilidade |
| --- | --- | --- |
| Entrada pública | Nginx | Encaminhar interface e webhooks |
| Interface e BFF | Angular 21 SSR, Node.js e Express | Renderizar a interface, manter sessões e intermediar autenticação/API |
| API interna | Spring Boot 3.4, Java 21 e JPA | Validar acessos, gerenciar contas e conciliar operações |
| Persistência local | H2 em volume Docker | Preservar contas, conexões e operações |
| Sessões | Redis 7.4 com AOF em volume Docker | Compartilhar sessões do BFF e preservá-las em reinícios |
| Integração demonstrada | Simulador `fake-ecommerce` | Enviar vendas e repasses autenticados |

O navegador recebe um cookie de sessão opaco e HttpOnly. JWTs ficam no armazenamento de sessão privado do BFF (Redis); hashes, tokens e configuração interna não chegam ao HTML ou bundle Angular. Origin e CSRF protegem os formulários; autorização é validada no Spring.

As vendas são compartilhadas no espaço de negócio desta instalação. Credenciais de ingestão continuam autorizadas por conexão; permissões administrativas dependem do perfil da conta.

## Executar localmente

Requisitos: **Docker com Compose v2** e **OpenSSL** para gerar o segredo local.

### 1. Configure o ambiente

Na primeira execução, rode os comandos na raiz do repositório. Se já tiver um `.env`, preserve o arquivo e confira as variáveis com base no modelo.

```sh
cp .env.example .env
openssl rand -hex 32
```

Copie o valor gerado para `JWT_SECRET` no `.env`. O arquivo é ignorado pelo Git.

### 2. Inicie os serviços

```sh
docker compose --env-file .env -f deploy/compose.yaml up --build -d --wait
```

Acesse [http://localhost:4000/login](http://localhost:4000/login).

O `.env.example` ativa `SPRING_PROFILES_ACTIVE=demo`, que provisiona exclusivamente para demonstração:

| Usuário | Senha | Perfil |
| --- | --- | --- |
| `admin` | `admin` | Administrador: cria, lista e promove usuários |
| `demo` | `demo` | Somente leitura da visão gerencial |

Somente essas duas contas têm troca de senha bloqueada. Novos usuários criados pelo administrador podem alterar suas senhas em **Minha conta**, inclusive após promoção. Ambas as contas predefinidas são criadas apenas com o perfil `demo`; remova esse perfil fora da demonstração. Não existe cadastro público.

### 3. Simule uma venda e um repasse

O emissor abaixo fornece uma credencial exclusiva da ferramenta de simulação; não é necessário copiar tokens para a interface.

```sh
export DEMO_TOKEN="$(docker compose --env-file .env -f deploy/compose.yaml run --rm -T token-issuer)"
docker compose --env-file .env -f deploy/compose.yaml run --rm --build simulator
unset DEMO_TOKEN
```

A operação `DEMO-1001` deve aparecer para qualquer usuário autenticado: venda de **R$ 100,00**, previsto e recebido de **R$ 90,00**, situação **Conciliada**. Reexecutar o simulador não duplica os eventos.

### 4. Encerre ou atualize o ambiente

```sh
# Encerrar preservando os dados no volume
docker compose --env-file .env -f deploy/compose.yaml down

# Reconstruir e iniciar com o código atualizado
docker compose --env-file .env -f deploy/compose.yaml up --build -d --wait
```

Reiniciar o frontend preserva as sessões ainda válidas no Redis. A primeira atualização da versão com sessões em memória para Redis exige um novo login. Encerrar o Compose sem remover volumes preserva contas, vendas e sessões.

## Desenvolvimento e testes

Para executar os testes: **Java 21 + Maven**, **Node.js 22** e npm compatível com o `package.json` do frontend. O teste HTTP do BFF também exige **Docker**, para provisionar Redis real isolado e descartável.

```sh
# Backend
cd app/backend
mvn test
```

Em outro terminal, a partir da raiz:

```sh
cd app/frontend
npm ci
npm test -- --watch=false
npm run test:bff
```

`test:bff` inclui o build de produção e exercita o BFF por HTTP com backend simulado e Redis real (containers temporários removidos ao concluir): cookies, CSRF, origem, rotação e expiração de sessão, ausência de tokens no HTML, fluxos administrativos, reinício de BFF/Redis, compartilhamento entre instâncias e indisponibilidade do armazenamento. Os testes Spring verificam as regras de negócio e autorização reais.

Para validar o pacote Java sem instalar Maven/Java localmente:

```sh
docker build -t b2b-sync-backend-check app/backend
```

O Dockerfile executa `mvn package`, incluindo os testes.

## Estrutura do repositório

```text
app/frontend/           Angular SSR e BFF
app/backend/            API Spring Boot
specs/                  Funcionalidades, contratos e critérios de aceitação
docs/decisions/         Decisões arquiteturais
deploy/                 Compose, Nginx e emissor da simulação
simulators/             Integrações demonstrativas
spec-handwritten.md     Visão consolidada do produto
```

Documentação e interface estão em português; nomes de arquivos, classes, métodos e configurações usam inglês. O contexto auxiliar em `.local/prompts/` fica fora do Git; requisitos compartilhados ficam nas specs versionadas.

## Configuração e limites atuais

- Configure origem pública, backend, cookie e tempos de sessão pelo ambiente. Consulte [.env.example](.env.example) e a [spec de configuração](specs/features/environment-configuration.md).
- HTTPS exige `SESSION_COOKIE_SECURE=true` e `PUBLIC_ORIGIN` correspondente à origem externa.
- Sessões ficam no Redis, configurado por `REDIS_URL` somente no servidor. São compartilhadas por instâncias com a mesma configuração e sobrevivem a reinícios normais com volume preservado. Mantêm 30 minutos de inatividade e limite absoluto de 8 horas, limitados também à validade do token. A troca de senha encerra a sessão atual; não revoga imediatamente outras sessões.
- Redis fica na rede interna, sem porta publicada. AOF com fsync por segundo pode perder aproximadamente o último segundo em falha abrupta; persistência não substitui alta disponibilidade. Redis indisponível faz o BFF responder 503, sem fallback em memória.
- A instalação representa um espaço de negócio compartilhado. Não há isolamento entre empresas/tenants nem segmentação por vendedor.
- LDAP, recuperação de senha, desativação e rebaixamento de contas são evoluções futuras. O perfil padrão não provisiona automaticamente um administrador.
- O build atual passa com aviso de orçamento do CSS do componente principal. Separar a interface em componentes menores é uma melhoria técnica pendente.
