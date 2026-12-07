# Orientações do projeto

- Documentação e specs em português; nomes de arquivos, classes, métodos e configurações em inglês. Interface em português, preservando a possibilidade de tradução futura.
- Antes de implementar funcionalidades, consultar `specs/` e manter contratos e critérios de aceitação consistentes com a implementação.
- Decisões de arquitetura ficam em `docs/decisions/`.
- Resumos dos prompts e contexto de trabalho ficam em `.local/prompts/`, ignorado pelo Git. Atualizar esse histórico quando houver decisões relevantes do usuário, sem registrar segredos. Esse histórico é auxiliar: requisitos compartilhados devem estar nas specs versionadas.
- Tokens de acesso ficam somente no BFF. Não serializar tokens ou configuração interna no Angular/HTML. Preservar autenticação e autorização no Spring.
- Não criar contas de demonstração fora do perfil `demo`.
