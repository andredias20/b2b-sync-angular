# Receber operações por conexão

O usuário cadastra uma conexão para a plataforma em que vende. O cadastro vincula a conexão ao usuário e identifica o adaptador responsável por interpretar os eventos daquela plataforma.

Ao receber um evento autenticado, o backend verifica se a conexão existe e se o remetente está autorizado a usá-la. O adaptador converte os dados externos para o formato interno, preservando a conexão de origem e a referência da operação na plataforma.

## Critérios de aceitação

- Dado um evento de venda válido para uma conexão cadastrada, após o processamento o usuário consegue consultar a venda com sua origem, referência e valor.
- Se duas conexões enviarem vendas com a mesma referência externa, o sistema mantém as vendas distintas.
- Se a plataforma reenviar o mesmo evento, o valor da operação é contabilizado uma única vez.
- Se a conexão for desconhecida ou o remetente não tiver acesso a ela, o backend rejeita a solicitação antes de acionar o adaptador.

O ponto de entrada e as condições de acesso estão no [contrato de webhooks](../contracts/webhook.md).
