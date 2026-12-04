# Conciliar vendas e repasses

O usuário precisa identificar vendas que ainda aguardam repasse e conferir os valores recebidos. Para cada venda, a consulta distingue o valor da venda, o valor previsto para repasse e o valor efetivamente recebido. O vínculo com o repasse deve respeitar a conexão e a referência de venda informada pela plataforma.

## Critérios de aceitação

| Cenário | Resultado esperado |
| --- | --- |
| A plataforma informa uma venda de R$ 100,00 com repasse previsto de R$ 90,00. Ainda não há recebimento. | A consulta exibe os dois valores e indica que o repasse está pendente. |
| A plataforma confirma um repasse de R$ 90,00 para essa venda. | A consulta identifica o repasse correspondente e exibe a venda como conciliada. |
| Para a mesma previsão, a plataforma confirma um repasse final de R$ 85,00. | A consulta indica divergência e mostra que o recebido ficou R$ 5,00 abaixo do previsto. |
| Há uma venda com a mesma referência em outra conexão. | O recebimento afeta apenas a venda da conexão que originou o repasse. |

Os cenários iniciais usam o valor previsto informado pela plataforma e um repasse final por venda. O cálculo da previsão a partir de tarifas, o tratamento de repasses parciais ou agrupados e os estornos dependem de regras a definir por integração.
