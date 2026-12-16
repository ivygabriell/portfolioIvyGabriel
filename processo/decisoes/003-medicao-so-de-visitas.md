# ADR 003: Medição só de visitas, pelo Cloudflare Web Analytics

## Status

Aceita

## Data

2026-12-11 (decisão da pessoa), mantida na aprovação do `SPEC.md` em 2026-12-15 (PR #46).

## Contexto

O sucesso do site é o número de entrevistas por mês, que a própria Ivy conta (`SPEC.md`). O site precisa dizer só se está sendo visitado (R-10).

O site não usa cookies nem coleta dados de quem visita, e por isso não tem aviso de privacidade. Cada script de terceiro amplia a CSP e conta no limite de JavaScript.

## Decisão

Medir **só as visitas**, com o **Cloudflare Web Analytics**, no plano gratuito e sem cookies:

- o script entra só no build de produção, por arquivo externo, com o identificador público na variável `CF_ANALYTICS_TOKEN`;
- o build falha se `AMBIENTE=producao` vier sem `CF_ANALYTICS_TOKEN`, ou se `AMBIENTE=previa` vier com ele;
- os dois endereços da medição entram na CSP só na produção, exatos e sem curinga;
- a injeção automática da medição pela Cloudflare fica desligada.

## Alternativas consideradas

São as que a pessoa viu em 2026-12-11, com os preços daquele dia.

### Plausible Starter

- Prós: mede eventos, além de visitas.
- Contras: US$ 9 por mês.
- Rejeitada: custo mensal para um dado de que o site não precisa.

### Medição própria num Worker

- Prós: grátis.
- Contras: um ponto de entrada público a mais, e sem painel.
- Rejeitada: aumenta o que é preciso proteger, sem ganho para o site.

## Consequências

- O site não sabe quem clicou no currículo ou no contato. Medir eventos é requisito novo e passa pela pessoa.
- O script da medição tem cerca de 10 KB comprimidos (protótipo de 2026-12-15) e conta nos 100 KB da abertura.
- O script não tem versão fixa, então não leva SRI. É um risco aceito no `CONSTRAINTS.md`, limitado ao endereço exato e à produção.
- O INP de visitas reais sai do painel do Cloudflare Web Analytics e fica na tabela "Medido" do `CONSTRAINTS.md`.
- A medição entra na T19, que depende da conta da pessoa na Cloudflare.
