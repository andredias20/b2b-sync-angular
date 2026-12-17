# Experiência visual da aplicação

## Etapa 1 — interface e preferências

- Angular com CSS próprio e variáveis semânticas, sem Tailwind.
- Login centralizado, rótulos visíveis, preenchimento automático, mostrar senha e feedback de envio. Distinguir credenciais inválidas de indisponibilidade; orientar solicitação de acesso ao administrador, sem cadastro público.
- Área autenticada com navegação lateral responsiva, barra superior, acesso a Minha conta e logout protegido por CSRF.
- Operações com indicadores derivados da consulta atual, busca por referência/plataforma/conexão e filtros combinados por situação, plataforma e conexão. Botões Buscar e Filtros expandem painéis inicialmente recolhidos. Recolher mantém os critérios; indicar busca/filtros ativos e oferecer Limpar filtros sem exigir reabertura. Valores recebidos nulos não representam recebimento. Identificar resultados filtrados e estado sem resultados.
- Minha conta apresenta nome do usuário, perfil, preferências e permissão de alterar a própria senha conforme os dados públicos fornecidos pelo backend. O tema é uma preferência deste navegador, não um dado de perfil persistido no servidor.
- Botão simples na barra superior alterna entre claro e escuro a partir do tema efetivo atual; usar o botão grava uma escolha explícita. Dropdown em Minha conta mantém Automático, Claro e Escuro. Temas sistema, claro e escuro. Persistir apenas preferência visual no navegador; respeitar SSR e indisponibilidade de armazenamento.
- Foco visível, navegação por teclado, contraste e adaptação a telas pequenas. Tabela com rolagem própria.

### Aceitação

1. Visitante recebe apenas login; usuário autenticado acessa operações e preferências.
2. Busca e filtro combinados preservam os dados originais e os indicadores informam seu escopo.
3. Falha de consulta não exibe totais fictícios. Estados vazio, erro e sessão expirada têm mensagens próprias.
4. Tema persiste ao recarregar, sem armazenar credenciais. Autenticação e tokens permanecem no BFF/Spring.
5. Login e logout continuam usando os contratos existentes.

## Etapa 2 — provisionamento administrativo

Sem cadastro público. Criação e troca de senha implementadas conforme [gestão de contas](account-management.md). Painel e promoção a administrador também estão implementados. Desativação, rebaixamento de papéis, vínculo com empresas e auditoria permanecem futuros. Autorização obrigatória no Spring; ocultar menu não constitui controle de acesso. Contas e privilégios explícitos seguem [gestão de contas](account-management.md).

## Etapa 3 — autenticação corporativa (futura)

Prever integração LDAP após definir diretório, conectividade e política de provisionamento. Separar identidade interna e permissões do mecanismo de autenticação. Não implementar conexão fictícia ou configuração de diretório no Angular.
