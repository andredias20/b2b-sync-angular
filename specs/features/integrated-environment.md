# Executar o ambiente integrado

O ambiente demonstrativo reúne o frontend Angular com SSR e o backend Spring Boot com Java 21. Cada aplicação tem um Dockerfile para build e execução. O Compose do projeto conecta os serviços e fornece à camada de servidor do frontend o endereço do backend por ambiente.

## Critérios de aceitação

- A partir do código do projeto, o Compose consegue construir e iniciar as duas aplicações e servir uma página renderizada pelo Angular.
- Ao alterar o endereço do backend na configuração do ambiente, a camada de servidor encaminha as consultas ao novo destino sem exigir alteração nos componentes.
- A entrada pública de webhooks permite que o simulador em `simulators/fake-ecommerce/` envie uma venda e o respectivo repasse para uma conexão cadastrada. A API interna permanece acessível apenas pela rede restrita.
- Após o processamento dos dois eventos, o usuário autenticado consegue consultar o resultado da conciliação pela interface.

A configuração segue [configuração por ambiente](environment-configuration.md). A interface usa [login e sessão BFF](bff-authentication.md); o emissor de JWT atende exclusivamente o simulador.
