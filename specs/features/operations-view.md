# Consultar operações na interface

O usuário autenticado abre a página de operações para acompanhar todas as vendas do espaço de negócio e conferir a situação de cada repasse. O frontend usa Angular com renderização no servidor (SSR). Os componentes apresentam os dados e os serviços de acesso à API encaminham as consultas pela camada de servidor do frontend.

## Critérios de aceitação

- Ao abrir a página com vendas registradas, o usuário consegue identificar a plataforma de origem, a referência, o valor da venda, os valores de repasse disponíveis e a situação da conciliação.
- Ao consultar um espaço de negócio sem operações, a página informa em português que ainda não há vendas. Se a consulta falhar, a página informa a falha.
- Ao acessar a página sem autenticação válida, o visitante não recebe dados de operações, inclusive no HTML renderizado pelo servidor.
- Rótulos, situações e mensagens são apresentados em português por padrão. É desejável organizar os textos para permitir futuras traduções para inglês e espanhol.

- Todos os usuários autenticados (ADMIN, USER e VIEWER) recebem as mesmas operações, independentemente do usuário associado à conexão. Indicadores, busca e filtros usam essa visão compartilhada. Não existe segmentação por vendedor nesta entrega.

As regras de acesso e os dados de consulta estão no [contrato da API do frontend](../contracts/frontend-api.md).

Ver [decisão de visão compartilhada](../../docs/decisions/shared-operations-view.md).
