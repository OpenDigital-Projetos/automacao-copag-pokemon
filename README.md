# Copag Pokémon Monitor Bot

Um bot automatizado que monitora produtos Pokémon na loja B2B da Copag usando tanto API quanto abordagem via navegador, enviando notificações para o Discord sobre disponibilidade e mudanças de preço.

## Funcionalidades

- Verificação automática a cada 30 minutos durante horário comercial (9h às 17h, segunda a sexta)
- Monitoramento via API GraphQL da loja Copag
- Fallback para abordagem via navegador quando a API falha
- Autenticação automática na plataforma B2B da Copag
- Notificações de disponibilidade e mudanças de preço via Discord
- Interface web para status e acionamento manual
- Paginação automática para obter todos os produtos Pokémon

## Tecnologias Utilizadas

- Cloudflare Workers - para hospedagem e agendamento
- Hono - framework web para Cloudflare Workers
- Discord.js - para envio de notificações
- Puppeteer - para automação do navegador e scraping
- Cheerio - para parsing de HTML

## Estrutura do Projeto

O projeto foi organizado em módulos para melhor manutenção:

- `src/bot/api.ts` - Comunicação com a API GraphQL da Copag
- `src/bot/browser.ts` - Interação via navegador usando Puppeteer
- `src/bot/discord.ts` - Notificações para o Discord
- `src/bot/monitor.ts` - Lógica principal de monitoramento
- `src/bot/types.ts` - Tipos de dados do sistema
- `src/bot/utils.ts` - Funções utilitárias
- `src/bot/index.ts` - Exportação das funções principais

## Configuração

### Variáveis de Ambiente

Crie um arquivo `.env` na raiz do projeto com as seguintes variáveis:

```
# Credenciais Copag
COPAG_EMAIL=contato@lojapokemonsuper.com
COPAG_PASSWORD=sua_senha_aqui

# Discord
DISCORD_TOKEN=seu_token_discord_aqui
DISCORD_CHANNEL_ID=id_do_canal_discord

# API
API_KEY=chave_para_trigger_manual

# Browser
CHROME_PATH=/caminho/para/chrome
```

### Instalação e Execução

1. Instale as dependências:
```
yarn install
```

2. Desenvolvimento local:
```
yarn dev
```

3. Testar o bot localmente:
```
yarn test-bot
```

4. Deploy para Cloudflare:
```
yarn deploy
```

## Customização

### Configuração do Monitor

Você pode alterar o comportamento do monitor ajustando as configurações em `src/bot/monitor.ts`:

```typescript
const defaultConfig: MonitorConfig = {
  checkIntervalMinutes: 30,
  notifyOnPriceChange: true,
  notifyOnAvailabilityChange: true,
  priceChangeThreshold: 5, // 5% de mudança de preço aciona notificação
  filterByCollection: ["Escarlate e Violeta"], // opcional
  maxPriceFilter: 100 // opcional
};
```

## Acesso via Web

O projeto inclui uma interface web simples para verificar o status do bot e acionar o monitoramento manualmente:

- **Página Inicial**: Mostra informações gerais do sistema
- **Status**: Exibe estatísticas de monitoramento
- **Acionar Manualmente**: Permite iniciar o monitoramento a qualquer momento usando a chave API

## Segurança

- As credenciais são armazenadas nas variáveis de ambiente 
- A rota de acionamento manual é protegida por uma chave API
- Use Secrets do Cloudflare Workers para armazenar dados sensíveis em produção

## Limitações

- Dependente da estrutura do site da Copag, pode precisar de ajustes se o site for modificado
- Requer um navegador Chrome instalado ou caminho configurado para execução

## Licença

MIT
