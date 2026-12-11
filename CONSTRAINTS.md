# Metas de qualidade

Última revisão: 2026-12-11, pela Lead, com as respostas da pessoa na mesma data. Vale para todo código do site (`SPEC.md`). Mudar este arquivo é mudar as regras do projeto: pede a aprovação da pessoa, num PR próprio e nunca junto com a mudança que estava falhando.

**Situação:** ainda não há código. A primeira tarefa do plano instala as ferramentas, cria os comandos abaixo e prova cada linha da tabela "Cobrado com número": um caso que viola a meta tem de falhar, um caso limpo tem de passar, e um erro da própria ferramenta tem de falhar. Até essa prova, a linha é intenção, não meta.

**Decisões da pessoa (2026-12-11):** as quatro dimensões entram (acessibilidade, desempenho no celular, segurança e cobertura); meta que falha **bloqueia** o PR; os números de desempenho são os da spec; a verificação no fim de cada tarefa fica em até 90 s, e o resto roda no CI de cada PR.

## Piso (sempre cobrado)

- Nenhum comentário novo que silencia uma verificação: `@ts-ignore`, `@ts-expect-error` sem motivo, `eslint-disable`, `istanbul ignore`, `v8 ignore`, `gitleaks:allow`.
- Nenhum `any` explícito e nenhum `catch` vazio.
- Nenhum esboço no lugar da implementação: `throw new Error("Not implemented")`, `TODO` no lugar do código.
- Nenhum teste pulado (`.skip`, `.only`, `test.fixme`) e nenhum teste apagado sem o motivo na mensagem do commit e a concordância da Lead.
- Nenhum segredo, número de WhatsApp real, e-mail pessoal ou token no repositório, nos testes ou nos logs. Os testes usam as fixtures falsas.
- Este arquivo não se afrouxa para uma mudança passar.

**Conferido por:** a revisão da Lead e do `code-reviewer` em todo PR, olhando o diff contra a base, e pelos comandos de tipos, lint e segredos abaixo.

## Cobrado com número

Toda linha bloqueia o PR quando falha (decisão da pessoa). "Fim da tarefa" é o `npm run check:tarefa`, que a Builder roda antes de entregar, em até 90 s; "CI" é o job "Testes, tipos e build" de todo PR.

| Dimensão | Meta | Por que este número | Conferido por | Roda em |
|---|---|---|---|---|
| Tipos | zero erros | TypeScript estrito é a primeira defesa contra erro bobo | `astro check` (com `tsc` em modo `strict`) | fim da tarefa, CI |
| Lint e formato | zero erros | um estilo só, sem discussão em PR | `eslint .` e `prettier --check .` | fim da tarefa, CI |
| Segredos | zero achados | o repositório é público | `gitleaks dir . --redact --no-banner` | fim da tarefa, CI |
| Testes unitários | todos passam | os critérios `[auto]` dos requisitos viram testes | `vitest run` | fim da tarefa, CI |
| Cobertura | linhas novas de cada PR com pelo menos 80% de cobertura | alto o bastante para exigir teste, baixo o bastante para aceitar uma linha de configuração | `vitest run --coverage` (lcov) cruzado com o `git diff` da base | fim da tarefa, CI |
| Testes de tela | todos passam, primeiro em 360 × 640, depois em 1280 × 720 | mobile-first (decisão 22) | `playwright test` | CI |
| Acessibilidade | zero violações do axe nas regras WCAG 2.0, 2.1 e 2.2 A e AA, de qualquer gravidade | o site é para clientes não técnicos, no celular; acessibilidade está nos requisitos | `@axe-core/playwright` em cada página, em cada estado da conversa e com o menu aberto | CI |
| Desempenho: carregamento | LCP até 2,5 s | limite de "bom" das Core Web Vitals | Lighthouse CI, perfil de celular, no build servido localmente, mediana de 3 execuções | CI |
| Desempenho: estabilidade | CLS até 0,1 | limite de "bom" das Core Web Vitals | Lighthouse CI, como acima | CI |
| Desempenho: resposta | TBT até 200 ms no laboratório | o INP (meta de 200 ms) só se mede com visitas reais; o TBT é o sinal de laboratório mais próximo | Lighthouse CI, como acima | CI |
| Desempenho: JavaScript | até 50 KB comprimidos na página inicial, somando todos os scripts | o site é HTML com ilhas de interação; acima disso, alguém trouxe um framework | Lighthouse CI (orçamento de recursos) | CI |
| Dependências | nenhuma vulnerabilidade alta ou crítica | abaixo disso é, quase sempre, ruído | `osv-scanner scan source -r .` | CI |
| Cabeçalhos e CSP | `public/_headers` com a CSP sem `unsafe-inline` em `script-src`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `frame-ancestors 'none'`, e nenhum `<script>` em linha no `dist/` | os cabeçalhos pedidos em `processo/requisitos.md` (R-15) e na revisão de segurança do PR #8 | teste que lê `public/_headers` e o HTML gerado | CI |
| Contato fora do texto | o número de WhatsApp da fixture nunca aparece em texto visível, `aria-label`, `title` ou `alt` | decisão da pessoa (R-06) | teste de tela com o número da fixture em vários formatos | CI |

Três verificações não dependem dos testes escritos pelo próprio projeto: o axe (regras da WCAG), o Lighthouse (navegador real) e o osv-scanner (base pública de vulnerabilidades).

O HSTS fica fora desta tabela até a pessoa confirmar que o HTTPS do domínio está estável (R-15). Quando entrar, vira uma linha nova, num PR próprio.

## Medido, ainda não cobrado

Registrado pela primeira tarefa com o valor do dia; a partir daí, não pode piorar mais que 0,5% sem explicação no PR.

| Métrica | Hoje | Direção |
|---|---|---|
| Cobertura do projeto | a medir na primeira tarefa | não cai |
| Peso da página inicial, sem o vídeo | a medir na primeira tarefa com o conteúdo de exemplo | não cresce sem motivo no PR |

## Exceções

Toda exceção tem dono, motivo e prazo de até 90 dias, e entra com a aprovação da pessoa (é mudança neste arquivo).

| ID | Regra | Caminho | Motivo | Dono | Vence |
|---|---|---|---|---|---|
| (nenhuma) | | | | | |
