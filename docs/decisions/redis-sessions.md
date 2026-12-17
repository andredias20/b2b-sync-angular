# Redis para sessões do BFF

## Contexto e decisão

A sessão em Map do processo encerrava logins a cada deploy e impedia compartilhar autenticação entre réplicas. Substituímos esse armazenamento por Redis obrigatório, privado, com volume e AOF. Esta decisão substitui a escolha de memória descrita na decisão BFF original.

O cookie continua opaco e não exige mudança no Spring. REDIS_URL é configuração exclusiva do servidor. Tokens e CSRF ficam em chaves com prefixo b2bsync:session:v1:. TTL representa a inatividade; expires contém o limite absoluto já limitado à validade do token. Um script Lua lê, verifica o limite e renova TTL atomicamente. Criação e renovação usam o relógio do Redis, evitando divergência de relógio entre réplicas do BFF. Somente criar sessão pode usar SET; leitura nunca restaura um snapshot antigo. DEL remove a sessão compartilhada no logout/rotação.

O cliente desabilita fila offline e limita espera por operação. Falha de armazenamento resulta em 503, sem fallback local ou logs de conexão com credenciais. A reconexão permite recuperar sessões ainda válidas sem reiniciar o BFF.

Redis local usa rede interna sem publicação de porta, healthcheck, AOF e appendfsync everysec. Persistência não é alta disponibilidade: perda de volume perde sessões e falha abrupta pode perder aproximadamente um segundo de gravações. Não há refresh token ou renovação da validade do JWT. O volume deve receber os mesmos cuidados de acesso que as credenciais do BFF.

## Validação

Testes HTTP com Redis real verificam rotação, expiração, reinício de BFF/Redis, compartilhamento entre processos, indisponibilidade e revogação por logout. Nenhuma instância mantém cache local de autenticação.

## Referências

- [Persistência Redis: AOF e políticas de fsync](https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/).
- [Uso de node-redis em produção e fila offline](https://redis.io/docs/latest/develop/clients/nodejs/produsage/).
