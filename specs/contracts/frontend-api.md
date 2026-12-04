# Consulta pela aplicação

O navegador acessa o frontend na mesma origem da página. A camada de servidor do Angular encaminha as chamadas para as rotas internas do backend sob `/api/*`, usando o endereço configurado para o ambiente. O backend valida o JWT em cada chamada e limita os resultados aos recursos autorizados para o usuário.

| Condição de consulta | Resultado esperado |
| --- | --- |
| Usuário autenticado com vendas | A resposta contém a origem, a referência da venda, o valor da venda, os valores de repasse previstos e recebidos disponíveis e a situação da conciliação. |
| Usuário autenticado sem vendas | A consulta retorna uma coleção vazia. |
| JWT ausente, inválido ou expirado | O backend responde com 401. |
| Há vendas pertencentes a outro usuário | Essas vendas ficam fora do resultado. |

A política de acesso do frontend é de mesma origem. A infraestrutura restringe o acesso direto à API interna. Credenciais das plataformas e endereços de serviços internos permanecem na camada de servidor. Os caminhos específicos de consulta sob `/api/*` e o esquema JSON serão definidos ao detalhar a API.
