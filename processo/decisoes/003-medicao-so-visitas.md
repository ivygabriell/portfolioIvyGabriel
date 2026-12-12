# ADR 003: Medição só de visitas, pelo Cloudflare Web Analytics

## Status

Aceita

## Data

2026-12-11

## Contexto

O sucesso do site é o número de pedidos de orçamento por mês. A Ivy conta esses pedidos no WhatsApp e no e-mail (`SPEC.md`). O R-10 pedia, na versão anterior, eventos da conversa: abertura, passo, envio e desistência por passo.

A pessoa quer a medição sem cookies. Os dados da conversa nunca podem sair do navegador antes do clique em enviar (R-06), e cada script de terceiro amplia a CSP.

A pessoa escolheu a medição em 2026-12-11 (decisão 25 de `processo/requisitos.md`), entre as opções com custo.

## Decisão

Medir **só as visitas**, com o **Cloudflare Web Analytics**, no plano gratuito, sem cookies:

- O script entra **só no build de produção**, por arquivo externo, com o identificador público na variável `CF_ANALYTICS_TOKEN`.
- O build falha se `AMBIENTE=producao` vier sem `CF_ANALYTICS_TOKEN`, ou se `AMBIENTE=previa` vier com ele (`CONSTRAINTS.md`).
- Os dois endereços da medição entram na CSP só na produção:
  - o do script em `script-src`;
  - o do envio em `connect-src`.
  A T02 confere esses endereços na documentação da Cloudflare, sem curinga.
- A injeção automática da medição pela borda fica desligada (R-15). O script vem só do build.
- Nenhum dado da conversa vai à medição. O R-10 foi reescrito, e os eventos da conversa saíram.

## Alternativas consideradas

### Plausible Starter

- Prós: eventos da conversa, painel pronto, sem cookies.
- Contras: US$ 9 por mês.
- Rejeitada: custo mensal para um dado que a pessoa já conta nos pedidos recebidos.

### Medição própria num Worker

- Prós: grátis e com controle total dos eventos.
- Contras: um ponto de entrada público a mais, sem painel, e código próprio para manter e proteger.
- Rejeitada: aumenta a superfície de ataque sem ganho claro para a primeira versão.

## Consequências

- Saber em que passo o cliente desiste da conversa fica fora da primeira versão. Volta como requisito novo, com a escolha da ferramenta e o custo, se a pessoa quiser.
- O INP de visitas reais vem do painel de Core Web Vitals do Cloudflare Web Analytics e fica na tabela "Medido" do `CONSTRAINTS.md`.
- O script da medição não tem versão fixa, então não leva SRI. É um risco aceito pela pessoa, limitado ao endereço exato e à produção.
- O script conta nos 50 KB de JavaScript da abertura, conferido por um Lighthouse sobre o build de produção (T02).
- Trocar a ferramenta depois muda a CSP e o build de produção, e pede a pessoa.
