# Sessões persistentes no Redis

## Comportamento

- Redis é o único armazenamento de sessão do BFF, configurado por REDIS_URL exclusivamente no servidor. Sem fallback em memória. Cookies continuam contendo somente identificador opaco.
- Cada chave contém CSRF e JWT da sessão, com TTL limitado pelo menor entre inatividade configurada e validade restante absoluta/token. Ler renova somente o TTL de uma chave existente; não grava uma cópia local ao final da requisição.
- Login regenera o identificador, apaga a sessão anterior e só entrega o cookie após persistir a nova sessão. Logout e alteração de senha apagam a sessão atual antes de confirmar sucesso.
- Leitura/renovação é atômica no Redis, sem recriar sessão revogada por requisição concorrente. Sessões expiradas não são recuperadas em reinícios.
- Falha de Redis retorna 503 com mensagem pública em português, sem expor configuração ou credenciais; novas conexões recuperam acesso quando o serviço retorna. Formulário JSON de criação recebe código unavailable.
- Compose usa Redis 7.4 na rede interna, sem porta publicada, healthcheck e volume redis-data. AOF com appendfsync everysec preserva sessões em reinício normal. Falha abrupta pode perder aproximadamente o último segundo de gravações; volume perdido não preserva sessões.
- JWTs permanecem na camada de servidor (BFF e Redis privado); Angular/HTML nunca recebem os tokens. O volume de sessões contém credenciais sensíveis e não deve ser publicado ou versionado.
- Réplicas do BFF devem compartilhar Redis, origem e limites de sessão. Não há implementação de balanceador ou alta disponibilidade do Redis nesta entrega.

## Aceitação

1. Mesmo cookie continua autenticado após reiniciar o processo BFF e após reinício normal do Redis preservando volume.
2. Duas instâncias consultam a mesma sessão; logout por uma impede autenticação pela outra, inclusive após reinícios.
3. Inatividade, limite absoluto e expiração do token continuam exigindo login, sem prorrogação pelo uso contínuo além do limite absoluto/token.
4. Cookie antigo após rotação e cookie desconhecido não autenticam. Tokens não aparecem em cookie, HTML ou bundle Angular.
5. Redis indisponível responde 503; retorno do serviço recupera sessões ainda válidas, sem autenticar com dados locais antigos.
6. GET concorrente com logout não ressuscita a chave. Configuração e dependências não são incorporadas ao bundle do navegador.

## Execução dos testes

`npm run test:bff` requer Docker. O teste provisiona um Redis isolado real, com publicação apenas em loopback e dados descartáveis; ao concluir remove somente seu container e volumes temporários. Backend Spring é simulado nesse teste HTTP. Regras Spring permanecem cobertas pelos testes Java.
