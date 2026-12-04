# Entrada de webhooks

A plataforma envia eventos por HTTP para `POST /integrations/{connectionId}/webhooks`. O identificador no caminho corresponde à conexão cadastrada pelo usuário. A rota aceita todas as origens na política de CORS. Cada entrega exige autenticação por JWT e autorização para a conexão indicada.

| Condição | Resposta proposta | Efeito |
| --- | --- | --- |
| JWT ausente ou inválido | 401 | O evento não segue para o adaptador. |
| JWT válido e conexão inexistente ou fora do acesso do remetente | 404 | Nenhuma operação é registrada. |
| Conexão autorizada e conteúdo inválido para o adaptador | 400 | A entrega é rejeitada. |
| Evento válido processado, inclusive reentrega de evento já processado | 204 | A operação é contabilizada uma vez. |

O formato do corpo depende da plataforma. Para os cenários iniciais, o adaptador precisa reconhecer o evento, a venda a que ele se refere e os valores pertinentes ao tipo de operação. O esquema de cada provedor, a emissão do JWT para os remetentes e a identificação de reentregas ficam para o detalhamento da integração.
