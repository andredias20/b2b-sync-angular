# Permissões de conta e provisionamento local

## Decisão

Permissões persistidas em `accounts`: ADMIN administra provisionamento e usa as operações; USER consulta operações compartilhadas e usa integrações próprias; VIEWER consulta, sem mutações de negócio. O filtro consulta o papel persistido para restringir o VIEWER; endpoints administrativos validam ADMIN no Spring. Tokens de ferramenta continuam vinculados ao proprietário existente e não podem administrar contas sem uma conta ADMIN correspondente.

`passwordLocked` identifica exclusivamente as contas predefinidas do perfil demo. O seed provisiona admin/admin e demo/demo, explicitamente define os papéis e mantém hashes existentes em reinícios. A migração de Admin para admin preserva userId, vendas e conexões, redefinindo uma vez a credencial pública para lowercase. Fora do perfil demo não há provisionamento automático.

Novos usuários recebem identificador interno independente de username e papel USER. O formulário de criação sempre provisiona USER; a promoção a ADMIN é uma ação separada e confirmada. A consulta de vendas agora é compartilhada conforme [decisão de visão gerencial](shared-operations-view.md). A autorização por proprietário permanece na ingestão, inclusive para ADMIN.

A troca da própria senha exige a senha atual e senha nova entre 8 e 72 bytes UTF-8, compatível com BCrypt. O BFF encerra a sessão atual após sucesso. Revogação de todas as sessões e autenticação corporativa LDAP são evoluções posteriores; tokens existentes continuam até expirar.

## Consequências

Não há cadastro público nem exposição de tokens/hashes no SSR. Persistir papéis no banco evita confiar em permissões enviadas pelo navegador. Perfil público inclui apenas username, role e passwordChangeAllowed. Seed restrito a demo permite credenciais públicas previsíveis somente nesse ambiente.

## Evolução: painel e promoção

ADMIN pode listar DTOs públicos de contas e promover USER para ADMIN mediante confirmação explícita na interface. A operação é idempotente e validada no Spring a cada chamada. Contas predefinidas permanecem protegidas; não há rebaixamento de administradores nesta entrega. A promoção mantém userId, vínculos e a permissão de troca de senha. O menu Usuários concentra criação e gestão, separado de Minha conta.

O formulário de criação em modal usa resposta JSON do mesmo BFF, mediante Accept explícito, preservando CSRF e Origin. O Angular recebe somente o resultado da operação, atualiza a lista já carregada e limpa os campos após confirmação 201. A senha permanece transitória no formulário, sem persistência no estado SSR ou armazenamento do navegador.
