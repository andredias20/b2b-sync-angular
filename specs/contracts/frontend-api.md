# Consulta pela aplicação

O navegador acessa o frontend na mesma origem da página. O BFF consulta `GET /api/operations` na API interna do Spring com o JWT da sessão, mantido no Redis privado. O navegador não recebe o token nem acessa diretamente a API interna.

Todo usuário autenticado recebe a visão gerencial compartilhada desta instalação, independentemente do usuário associado à conexão.

| Condição de consulta | Resultado esperado |
| --- | --- |
| Usuário autenticado com vendas | A resposta contém todas as operações disponíveis no espaço de negócio. |
| Espaço de negócio sem vendas | A consulta retorna uma coleção vazia. |
| JWT ausente, inválido ou expirado | O backend responde com 401. |
| Há vendas de conexões associadas a outros usuários | Essas vendas também aparecem para ADMIN, USER e VIEWER autenticados. |
| Backend indisponível | O BFF apresenta estado de falha de consulta, sem indicadores fictícios. |
| Redis indisponível | O BFF responde 503, sem utilizar sessão local ou expor operações. |

## Resposta interna de operações

`GET /api/operations` retorna um array, ordenado por conexão e referência da venda:

| Campo | Tipo | Significado |
| --- | --- | --- |
| connectionId | string | Identificador da conexão |
| platform | string | Plataforma de origem |
| saleReference | string | Referência da venda na conexão |
| saleAmount | number | Valor da venda em reais |
| expectedAmount | number | Repasse previsto em reais |
| receivedAmount | number ou null | Repasse informado; null enquanto ausente |
| status | PENDING, MATCHED ou DIVERGENT | Situação da conciliação |

O HTML SSR apresenta os dados e o estado público da página; nenhum segredo de integração ou endereço interno faz parte desse estado. Visitantes sem sessão válida recebem apenas o login, sem operações.

Busca e filtros são aplicados à coleção carregada no Angular. Os indicadores continuam resumindo a coleção completa, não somente as linhas filtradas. A consulta atual não implementa paginação ou filtro temporal.

O login e a persistência seguem o [contrato de autenticação](authentication.md). A autorização de envio de eventos é independente da consulta compartilhada; ver [webhooks](webhook.md).
