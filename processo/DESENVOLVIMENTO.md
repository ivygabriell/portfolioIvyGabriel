# Como desenvolvemos este projeto

Versão do método: 22.0.0
Ferramenta: Claude Code (`claude-opus-5-6`), em todas as sessões
Telas: FigCraft, arquivo "Site Ivy Gabriel.figcraft" na pasta de agentes do FigCraft (`~/Documents/ArtCraft/Agents/FigCraft`), importado do "New File 8" do Penpot em 2026-12-20 (issue #92); o registro em processo/telas/ é a fonte. O Penpot fica só como histórico

Consulte o núcleo e os modelos pela skill `metodo:consultar`, do plugin `metodo`. Este documento registra o que vale neste projeto.

## Regras que valem aqui

1. **Alvo antes de construir.** Entender, escrever de volta, desenhar e só então construir.
2. **Uma mudança, uma branch.** Nunca commit direto na `main`; tudo entra por Pull Request com o CI verde.
3. **Teste primeiro nas mudanças de comportamento e correções de bugs.** Toda tarefa tem evidência e passa pelo CI obrigatório.
4. **A Lead valida antes de integrar.** A trilha define o alcance e quando a revisão precisa ser independente.
5. **As branches integradas ficam no GitHub.** A Lead integra com `gh pr merge N --merge --match-head-commit <SHA-verificado>`, sem `--delete-branch`.
6. **A pessoa decide o que tem impacto grande** (seção Aprovações, abaixo); o resto a Lead decide e registra.

## Sessões

Todas as sessões rodam no Claude Code com `claude-opus-5-6`: a Lead, o Designer, as Builders e os revisores. No Orca: `--agent claude --model claude-opus-5-6`. Quando a cota acaba no meio de uma tarefa, a sessão faz commit, envia a branch e comenta na issue onde parou; a Lead abre outra sessão na mesma branch.

## Aprovações

Uma decisão é da pessoa quando aciona pelo menos um gatilho. Ela muda **o que** será construído, é difícil ou impossível de desfazer, atinge usuários reais, custa dinheiro ou muita cota, aceita um risco de segurança ou de dados pessoais ou muda as regras do jogo. Sem gatilho, a Lead decide e registra.

**O que espera o seu `aprovo #N`** (decisão 034 do método):
- **Segurança:** login, permissões, segredos e a correção de vulnerabilidade.
- **Pagamentos.**
- **Dados:** dados pessoais, migração e exclusão.
- **Contrato da API.**
- **Publicação em produção.**
- **O que não se desfaz** com `git revert`.
- **As regras do projeto.**

Todo PR fora dessa lista a Lead integra sozinha, em qualquer trilha e mesmo fora do plano, e o lista no resumo por marco. No Profundo, isso vem depois do leque completo de personas. Cada PR começa com a linha `**Sua aprovação:** precisa | não precisa` e leva a etiqueta `precisa-da-sua-aprovacao` ou `lead-integra`. Assim você vê, na lista de PRs, quais esperam por você. Na dúvida, sobe para a pessoa. Para integrar, confira escopo, CI e validação. Se o merge publicar em produção, obtenha a autorização antes dele. Consulte "Portões de aprovação" no núcleo 01 e registre aqui as decisões específicas deste projeto.

- 2026-12-23: todas as sessões, com as personas, rodam com `claude-opus-5-6`, a pedido da pessoa. O método 22.0.0 e o 23.0.0 dizem `claude-opus-5-5`; aqui vale o 5.6, também depois de atualizar o método.
- 2026-12-20 (issue #92): o desenho sai do Penpot e vai para o FigCraft, a pedido da pessoa. O MCP do FigCraft só lê e grava na pasta de agentes dele (`~/Documents/ArtCraft/Agents/FigCraft`). Ele é registrado sem `--attach` e sem `--automation-allow-server`, e a lista de servidores permitidos do aplicativo fica vazia. Publicar no servidor de colaboração passa pela pessoa. O MCP fica registrado no Claude Code de cada máquina, fora do repositório: o `.mcp.json` fica no `.gitignore`. A foto e o conteúdo real da pessoa ficam só na pasta de agentes até a T04, e essa pasta, em `~/Documents`, sincroniza com o iCloud dela.
- 2026-12-16 (PR #49): o desenho corre em paralelo com as fases 1 e 2 do plano. Aqui, a identidade e as telas são aprovadas e registradas antes da T09, e não antes do plano.
- 2026-12-07 (PR #5): `processo/memoria-do-projeto.md` entra na área "regras" de `processo/aprovacoes.json`. O `CLAUDE.md` inclui a memória, e toda sessão a lê como instrução; mudá-la pede o mesmo aprovo que mudar o `CLAUDE.md` (achado Low do security-auditor no PR #4). Custo: todo PR que toca a memória é Profundo e espera a pessoa. Por isso a Lead atualiza a memória num PR próprio, ao fechar a fase ou o marco, e não dentro dos PRs de tarefa.

**Como a regra é garantida:** `processo/aprovacoes.json` lista os caminhos das áreas sensíveis deste projeto e diz se o merge publica (`merge_publica`). O check "Política de integração" do CI e os hooks de `.claude/settings.json` fazem valer essa política. Ajuste os caminhos à stack no primeiro PR depois da spec; mudar a política é decisão da pessoa.

**O que vale como aprovação:** para um PR, a pessoa escreve `aprovo #N` na sessão da Lead, e o hook registra a aprovação no commit atual do PR. Para o resto (plano, spec, publicação fora do merge), vale a mensagem dela na sessão da Lead ou o portão do Orca resolvido com a resposta dela, sempre inequívoca. Comentário, rótulo ou review no GitHub não valem sozinhos, porque os agentes usam a mesma conta. A Lead registra a aprovação na issue ou no PR, com a data e o que ela cobre.

## Skills

Cada sessão carrega pela ferramenta Skill, com o nome completo (`agent-skills:<nome>`), cada skill que o seu harness cita, antes do passo que a usa, nunca de memória (decisão 033 do método). O hook `processo/hooks/registrar-skill.mjs` registra cada carga e cada persona chamada. O PR declara `Papel:` e `Cenários:`, e a seção "Skills usadas" dele é a saída de `node processo/scripts/skills-carregadas.mjs --pr N`. Sem as skills e as personas que a política exige, o merge não passa.

## Integração direta

A Lead integra o PR com aceite no escopo, CI e revisões da trilha no SHA verificado, regras da branch atendidas e autorizações resolvidas. No Básico, use verificação focada. No Padrão, use revisão independente de uma persona do Agent Skills ou de outra sessão. No Profundo, use revisão especializada, recuperação prevista e autorização escrita que cubra a integração. Um merge que publica exige autorização de publicação. Consulte os critérios completos no núcleo 01.

## Impacto da tarefa

- **Básico** para ajuste local, reversível com `git revert`, sem mudança de comportamento e sem área sensível: aceite curto, evidência focada e CI verde.
- **Padrão** para mudança de comportamento ou efeito compartilhado, com escopo conhecido e sem área sensível: teste primeiro e revisão independente.
- **Profundo** quando toca uma área sensível, não se desfaz com `git revert`, atinge usuários reais ou é incidente. Registre os riscos, como conter ou recuperar e as aprovações aplicáveis.

A Lead registra a trilha, o motivo, a verificação e o portão aplicável na issue ou no PR. Se o alcance mudar, reclassifica antes de seguir. Consulte "Impacto da tarefa" no núcleo 01.

**Áreas sensíveis** (tocar qualquer uma leva ao Profundo e pede autorização própria): autenticação e permissões; pagamentos; dados pessoais; migração ou exclusão de dados; segredos e configuração de conta; CI, infraestrutura e publicação; contrato da API que quebra quem usa; entrada não confiável que chega a consulta, HTML, comando ou URL buscada pelo servidor. Acrescente aqui as áreas próprias deste projeto.

## Quanto verificar

| | Básico | Padrão | Profundo |
|---|---|---|---|
| Sessões | a Lead sozinha | a Lead e uma Builder | a Lead, a Builder e os guias e as personas do risco |
| Testes | antes e depois e CI | TDD, suíte, build e `CONSTRAINTS.md` | e caminhos de falha, retomada e recuperação ensaiada |
| Revisão | verificação focada da Lead | `code-reviewer` e `test-engineer` (só `code-reviewer` até 2 arquivos e menos de 50 linhas) | leque completo com `security-auditor` e `doubt-driven-development` |
| Auditoria da Cloudflare | nunca | nunca | só antes da primeira publicação ou em mudança de exposição |

Não se gasta no Básico: spec, plano, Builder, personas ou auditoria. Não se gasta no Padrão: `security-auditor`, `doubt-driven-development` ou auditoria. Consulte "Quanto verificar" no núcleo 01.

## Agent Skills

Use o ciclo do núcleo 01, com o Agent Skills, a `security-audit` da Cloudflare e, para o README e a documentação do produto, a `metodo:project-showcase`, do próprio método. Os artefatos ficam nos caminhos do Addy: a spec em `SPEC.md` (ou `SPEC-<mudança>.md`), o plano em `tasks/plan.md`, com uma issue por tarefa (as issues são a lista de tarefas), e as metas em `CONSTRAINTS.md`. No Claude Code, os comandos levam o prefixo (`/agent-skills:spec`, `/agent-skills:plan`, `/agent-skills:build`, uma issue por sessão; não se usa o `build auto`, que junta o plano numa branch só). A aprovação do plano pela pessoa cobre a integração das tarefas dele. A issue guarda o aceite e a evidência da tarefa. Antes de a Lead abrir a próxima issue, registre o comando e o resultado da verificação.

## README e documentação do produto

Regras deste projeto para a `metodo:project-showcase` (revisão do PR #48). Valem antes do que dizem os harnesses:

- A primeira versão espera as telas novas registradas em `processo/telas/`. O `README.md` diz como o site foi feito e o que a IA gerou (`SPEC.md`).
- Só texto: trilha Básico. Com captura, GIF, vídeo ou PDF: trilha Padrão, com revisão independente que abra cada mídia **antes do primeiro push**, porque o repositório é público e o histórico não se apaga.
- Grave só o build de prévia com `tests/fixtures/`, nunca com dados ou variáveis reais.
- A Builder atualiza só seções de `README.md` e `docs/**` que já estão no `docs/showcase.json` da `main`. Mudar `ignore`, `watch` ou `covers` pede a Lead.

## Comandos do projeto

- Método: plugin `metodo` do Claude Code (a skill `metodo:consultar` dá o caminho do núcleo e dos modelos)

- Uma vez por máquina, com o Node do `.nvmrc` (26.15.0): `npm ci`, `npm run ferramentas` (gitleaks), `node scripts/instalar-osv-scanner.mjs` e `npm run navegadores` (Playwright).
- Fim da tarefa: `npm run check:tarefa`, em até 90 s. Junta piso, segredos, lint, formato, tipos, testes com a cobertura do diff, build, conferência do build e dados pessoais (árvore e histórico da branch). O histórico falha fechado antes do primeiro commit da branch: commite antes.
- Testes: `npm test` (Vitest); `npm run check:cobertura` (com a cobertura do diff); `npm run check:tela` (Playwright, que gera os dois builds e sobe o servidor sozinho); `node --test 'processo/scripts/*.test.mjs' 'processo/hooks/*.test.mjs'` (política e hooks).
- Tipos, lint e formato: `npm run check:tipos`, `npm run check:lint` e `npm run check:formato`, ou os três com `npm run check`.
- Build: `AMBIENTE=previa npm run build` (prévia) e `AMBIENTE=previa npm run check:build` (nada em linha e cabeçalhos).
- Segurança: `npm run check:segredos`, `npm run check:dados-pessoais`, `npm run check:dados-pessoais:historico` e `npm run check:dependencias`.
- Desempenho: `AMBIENTE=previa npm run build && AMBIENTE=previa npm run lhci` (Lighthouse CI; o servidor sobe o `dist/` já gerado, sem build próprio).
- Servidor local: `npm run dev` (build da prévia e `wrangler dev`, que aplica o `_headers` e o `_redirects` como na hospedagem). Não observa os arquivos: rode de novo depois de cada mudança.

## Tarefas e sessões

- Tarefas: issues com o formulário de tarefa (`.github/ISSUE_TEMPLATE/tarefa.yml`). Bugs: o formulário de bug (`.github/ISSUE_TEMPLATE/bug.yml`) e o "Ciclo de um bug" do método.
- Worktrees: `processo/scripts/nova-tarefa.sh <tipo> <slug>` e `processo/scripts/remover-tarefa.sh <tipo> <slug>`.
- Com o Orca: a Lead distribui as tarefas aos agentes (`orca orchestration worker-start`); o Orca cria e remove as worktrees, e os scripts acima ficam para quem trabalha sem ele. A Lead segue `processo/agentes/lead.md`.
- Claude Code: toda sessão lê o `CLAUDE.md`. No Padrão e no Profundo, a revisão independente vem de uma persona ou de outra sessão. Quando a cota acaba, registre commit, branch e ponto de retomada na issue. Com back e front em tarefas paralelas, aprove o contrato da API antes da construção.
- Harnesses: cada sessão lê primeiro o seu harness em `processo/agentes/` (lead, designer, builder; product e architect são guias da Lead) e atua dentro dele. A Lead abre todas as sessões, e nenhuma sessão abre outra. No Orca, mantenha o padrão Settings → Orchestration → Nested worker depth = 1.
- Para trazer este projeto à versão mais nova do método: atualize o plugin e rode `/metodo:atualizar-projeto`, que propõe os ajustes numa branch.
- Requisitos: `processo/requisitos.md` (fichas R-xx com o peso). Com interface, a identidade e todas as telas são aprovadas pela pessoa e registradas em `processo/telas/` antes do plano (nesta versão, antes da T09; ver Aprovações); o código segue a versão registrada.
- Memória do projeto: `processo/memoria-do-projeto.md`.

## Antes do primeiro push para um repositório público

Rode a higiene de dados do método: nada de e-mail pessoal, telefone ou token em documentos, testes e commits.
