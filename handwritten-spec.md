# b2b-sync-angular-spring

Objetivo do projeto criar um sistema capaz de centralizar as operações de venda B2C realizadas em plataformas como marketplaces e e-commerces e conciliar seus valores de venda com os repasses a serem recebidos.

# Initial structure:

## Folder structure
```
app/{frontend, backend}
specs/{features, contracts}
deploy/
docs/decisions/
simulators/fake-ecommerce/
```


### Backend
- Springboot - Java 21
  - cors - 
    - front routes: same origin
    - webhook routes: all origins
  - Security with JWT: any route
  - Routes
    - Webhook:
      - /integrations/{connectionId}/webhooks
        - allow only request witch match our internal {connectionId} register. (added/configured by the user)
        - send to designated Adapter to be processed and internalize the data.
      - /api/*
        - answer to frontend requests only with auth.
- compose and Dockerfile configurations.


### Frontend

- Angular com SSR.
- Componentes para interface e serviços para acesso à API.
- Camada de servidor para intermediar chamadas ao backend.
- Configuração do endereço do backend por ambiente.
- Dockerfile para build e execução.
- Integração ao Compose do projeto.

> Documentação e specs devem ser escritas em Portugues.
> Nomes de classes, metodos, arquivos e configurações devem seguir padrão em ingles.
> Já o conteudo das páginas deve seguir portugues por padrão como usuário final. De preferencia possuindo a possibilidade de outras linguagens (EN, ES)
