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

## Estado atual

O repositório está na fase inicial de definição de escopo e arquitetura. A aplicação, as integrações e as instruções de execução ainda serão implementadas.
