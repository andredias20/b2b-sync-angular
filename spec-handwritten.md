# B2B Sync — especificação consolidada

## O que estamos construindo

Uma aplicação gerencial para acompanhar vendas B2C realizadas em marketplaces e lojas virtuais. A equipe de negócio precisa enxergar quanto vendeu, quanto espera receber, quanto já recebeu e quais repasses precisam de conferência.

As operações pertencem ao espaço de negócio compartilhado desta instalação. Quem entra na aplicação vê as mesmas vendas, independentemente de quem cadastrou a integração. Não há segmentação por usuário ou vendedor nesta etapa.

Esta é a visão consolidada do produto. Contratos HTTP e critérios detalhados ficam em [specs/](specs/README.md); decisões técnicas ficam em [docs/decisions/](docs/decisions/).

## A experiência esperada

O visitante encontra um login centralizado, em português, com rótulos claros, opção de mostrar a senha e feedback de envio e de falha. O acesso é provisionado por administradores: não existe cadastro público.

Após entrar, a pessoa encontra navegação lateral, barra superior e uma visão gerencial de operações. Os indicadores resumem todas as operações carregadas: quantidade, repasse previsto, recebido e número de divergências. Um repasse ainda não informado é exibido como ausente, não como pagamento de valor zero.

A tabela apresenta plataforma, conexão, referência da venda, valor vendido, previsto, recebido, situação e diferença. Os botões Buscar e Filtros expandem os controles quando necessário. A busca combina referência, plataforma e conexão; os filtros combinam situação, plataforma e conexão. Recolher o painel mantém os critérios, indica o que está ativo e permite limpar a consulta. Filtrar a tabela não altera o escopo dos indicadores.

A interface usa Angular e CSS próprio, sem Tailwind. Deve adaptar-se a telas menores, oferecer foco visível e controles acessíveis por teclado. A barra superior alterna claro/escuro por um botão. Minha conta permite escolher Automático, Claro ou Escuro e salva apenas a preferência visual no navegador.

## Pessoas, acesso e contas

| Perfil | Consulta gerencial | Integrações próprias | Administração de usuários |
| --- | --- | --- | --- |
| ADMIN | Todas as operações | Permitida | Criar, listar e promover USER para ADMIN |
| USER | Todas as operações | Permitida | Não permitida |
| VIEWER | Todas as operações | Sem mutações | Não permitida |

Somente no perfil de execução `demo`, existem as contas públicas `admin/admin` (ADMIN) e `demo/demo` (VIEWER). Apenas essas contas predefinidas têm alteração de senha bloqueada. O seed é idempotente; a migração da antiga conta `Admin` preserva seu identificador e os vínculos de dados.

O administrador usa o menu Usuários para consultar as contas e adicionar usuários. Adicionar usuário abre um modal com nome e senha inicial. O envio mantém o modal aberto, impede reenvios durante a requisição e mostra no rodapé um check de sucesso ou indicador de falha com o motivo. O sucesso depende de confirmação do servidor, atualiza a lista e limpa os campos. Falha de rede significa que a criação não pôde ser confirmada.

Novas contas começam como USER. A promoção para administrador exige confirmação com o nome do usuário e a explicação do acesso concedido. As contas predefinidas são protegidas dessa operação. Não há rebaixamento ou exclusão de usuários nesta entrega.

Usuários provisionados pelo administrador podem alterar a própria senha em Minha conta, inclusive após promoção. A tela deixa essa permissão explícita. A troca exige senha atual, nova senha e confirmação; depois encerra a sessão atual. Senhas novas têm de 8 a 72 bytes UTF-8 e são armazenadas com BCrypt. Nomes reservados não podem ser criados pela API.

## Vendas e conciliação

Cada conexão identifica uma plataforma e o adaptador que interpreta seus eventos. A integração demonstrada é `fake-ecommerce`.

Eventos de venda informam valor vendido e repasse previsto. Eventos de repasse informam o valor recebido. Reentregar um mesmo evento não duplica a operação. A conciliação distingue pendência, recebimento correspondente ao previsto e divergência, conforme as [regras de conciliação](specs/features/payout-reconciliation.md).

A consulta é compartilhada, mas a ingestão continua exigindo credencial autorizada para a conexão indicada. Compartilhar a visão gerencial não concede permissão de enviar eventos a outra conexão.

## Fronteiras de segurança

O navegador conversa com o frontend/BFF na mesma origem. O BFF mantém tokens de acesso no armazenamento de sessão Redis privado e entrega apenas um cookie de sessão opaco, HttpOnly. Tokens, hashes e configuração interna não são serializados para Angular ou HTML.

O Spring valida autenticação e autorização. Esconder menus não constitui controle de acesso. Login, logout e mutações de conta exigem Origin válida e CSRF. Sessões não compartilham credenciais ou estado de autenticação; operações gerenciais são intencionalmente compartilhadas.

A API Spring fica na rede interna do Compose. O gateway publica a interface e os webhooks. O perfil padrão não cria contas de demonstração.

## O que comprova a entrega

- ADMIN, USER e VIEWER autenticados recebem a mesma consulta gerencial; visitantes não recebem operações, inclusive no HTML SSR.
- Vendas e repasses são conciliados sem duplicação por reentrega.
- VIEWER não cria contas, conexões ou eventos; USER não administra contas.
- ADMIN lista apenas dados públicos das contas e pode criar e promover usuários mediante os fluxos descritos.
- Usuários comuns podem trocar a própria senha; contas predefinidas não podem.
- Busca e filtros combinados preservam o resumo geral; erros e estados vazios são explícitos.
- O modal confirma sucesso somente após resposta do servidor e distingue erros de validação, duplicidade, acesso e indisponibilidade.
- Build, testes Spring, testes Angular e teste HTTP do BFF validam os contratos. O [histórico de tarefas](specs/tasks.md) registra as verificações realizadas.

## Limites atuais e evolução

Esta versão representa um espaço de negócio por instalação; não implementa empresas independentes no mesmo banco. Eventual arquitetura multitenant deve definir escopo por empresa. Segmentação por vendedor não faz parte desta entrega.

Sessões do BFF ficam no Redis privado e são compartilhadas entre instâncias. Reinícios normais preservam logins ainda válidos quando o volume é mantido. TTL respeita inatividade e limite absoluto/token; indisponibilidade do Redis retorna 503 sem fallback local. AOF com fsync por segundo pode perder aproximadamente o último segundo em falha abrupta. Alterar senha encerra a sessão atual; outras sessões seguem seus limites de expiração existentes.

LDAP/autenticação corporativa, desativação de contas, rebaixamento de perfis, auditoria administrativa, novas plataformas e filtros por período dependem de especificações futuras. O modelo atual não recebe eventos com data de venda para oferecer um filtro temporal confiável.

A demonstração usa H2 persistente em volume Docker. Não há recuperação de senha por e-mail ou provisionamento de administrador de produção nesta entrega.

A persistência de sessão e seus critérios detalhados estão na [spec de sessões Redis](specs/features/persistent-sessions.md).
