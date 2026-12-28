// Testes da conferência dos tokens entre o tokens.json e o export dtcg do FigCraft (issue #95).
// Rode com: node --test processo/scripts/conferir-tokens.test.mjs
//
// As três fixtures ficam congeladas em tests/fixtures/, para o teste medir só o script:
// - tokens-figcraft.dtcg.json: o export real do arquivo do desenho (variable.export com
//   {"format":"dtcg"}), de 2026-12-20, só reformatado pelo Prettier;
// - tokens-origem.json: a cópia do processo/telas/tokens.json do mesmo dia;
// - tokens-figcraft.variaveis.json: a lista das variáveis do mesmo arquivo (variable.export com
//   {"format":"json"}), de 2026-12-21, com o export dtcg do dia igual ao de 2026-12-20, só
//   reformatada pelo Prettier.
// Conferir os tokens vivos é o passo do Designer (processo/telas/conferir-tokens.md), não deste teste.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, '..', '..');
const SCRIPT = join(AQUI, 'conferir-tokens.mjs');
const ORIGEM = join(RAIZ, 'tests', 'fixtures', 'tokens-origem.json');
const EXPORT = join(RAIZ, 'tests', 'fixtures', 'tokens-figcraft.dtcg.json');
const LISTA = join(RAIZ, 'tests', 'fixtures', 'tokens-figcraft.variaveis.json');

const PASTA = mkdtempSync(join(tmpdir(), 'conferir-tokens-'));
after(() => rmSync(PASTA, { recursive: true, force: true }));

function rodar(args, env = {}) {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], {
    encoding: 'utf8',
    timeout: 10_000,
    env: { ...process.env, ...env },
  });
  return { status: r.status, saida: r.stdout, erro: r.stderr };
}

const conferir = (origem, exportado, { env, lista = LISTA } = {}) =>
  rodar(['--origem', origem, '--export', exportado, '--lista', lista], env);

// Cada arquivo do teste numa pasta própria, dentro da pasta temporária apagada no fim.
function arquivoTemporario(nome, conteudo) {
  const arquivo = join(mkdtempSync(join(PASTA, 'caso-')), nome);
  writeFileSync(arquivo, conteudo);
  return arquivo;
}

// Uma cópia do export real, com uma mudança feita pelo teste.
function exportMudado(mudar) {
  const dados = JSON.parse(readFileSync(EXPORT, 'utf8'));
  mudar(dados.Tokens.Tokens, dados);
  return arquivoTemporario('export.json', JSON.stringify(dados));
}

// Uma cópia da lista das variáveis, com uma mudança feita pelo teste.
function listaMudada(mudar) {
  const dados = JSON.parse(readFileSync(LISTA, 'utf8'));
  mudar(dados.meta);
  return arquivoTemporario('variaveis.json', JSON.stringify(dados));
}

// Uma cópia da lista com `total` variáveis na coleção Tokens, para um export com tokens a mais ou
// a menos: no FigCraft, a lista e o export saem do mesmo arquivo.
function listaComTotal(total) {
  return listaMudada((meta) => {
    const [colecao] = Object.values(meta.variableCollections);
    const ids = Object.keys(meta.variables);
    for (const id of ids.slice(total)) delete meta.variables[id];
    for (let i = ids.length; i < total; i += 1) {
      meta.variables[`teste:${i}`] = { id: `teste:${i}`, variableCollectionId: colecao.id };
    }
  });
}

// Uma cópia da origem congelada, com uma mudança feita pelo teste.
function origemMudada(mudar) {
  const dados = JSON.parse(readFileSync(ORIGEM, 'utf8'));
  mudar(dados);
  return arquivoTemporario('tokens.json', JSON.stringify(dados));
}

// --- O que bate ---

test('o export real bate com o tokens.json: sai com 0 e zero divergências', () => {
  const r = conferir(ORIGEM, EXPORT);
  assert.equal(r.status, 0, r.saida + r.erro);
  assert.match(r.saida, /^Resultado: 0 divergências\.$/m);
  assert.match(r.saida, /^Conferidos: 93 tokens no tokens\.json e 93 no export\.$/m);
});

test('o conjunto movimento fica fora da conferência, como exceção declarada', () => {
  const r = conferir(ORIGEM, EXPORT);
  assert.match(r.saida, /^Exceção declarada: movimento \(28 tokens, só no tokens\.json\)\.$/m);
});

test('um peso que vem como number no export bate com o peso do tokens.json', () => {
  const exportado = exportMudado((t) => {
    t.peso_regular = { $type: 'number', $value: 400 };
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 0, r.saida + r.erro);
});

test('uma cor opaca com alpha 1 no export bate com o hex de 6 dígitos', () => {
  const exportado = exportMudado((t) => {
    t.cor_papel_50.$value.alpha = 1;
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 0, r.saida + r.erro);
});

test('no tokens.json, um número em JSON bate com a medida do export', () => {
  const origem = origemMudada((o) => {
    o.primitivos.espaco['4'].$value = 16;
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 0, r.saida + r.erro);
});

test('no tokens.json, uma fonte em texto bate com a fonte do export', () => {
  const origem = origemMudada((o) => {
    o.primitivos.fonte.nome.$value = 'Bricolage Grotesque';
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 0, r.saida + r.erro);
});

test('as chaves com $ nos grupos do tokens.json são metadados e ficam de fora', () => {
  const origem = origemMudada((o) => {
    o.primitivos.cor.$description = 'cores';
    o.primitivos.cor.papel.$type = 'color';
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 0, r.saida + r.erro);
});

test('os metadados $extensions e $deprecated nos grupos do tokens.json ficam de fora', () => {
  const origem = origemMudada((o) => {
    o.primitivos.cor.$extensions = { 'com.exemplo': { nota: 'x' } };
    o.primitivos.cor.papel.$deprecated = false;
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 0, r.saida + r.erro);
});

test('um número negativo em texto no tokens.json é lido como número', () => {
  const origem = origemMudada((o) => {
    o.primitivos.espaco['4'].$value = '-16';
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /^diverge  espaco\.4  tokens\.json: -16  export: 16$/m);
});

test('um número em texto terminado em ponto no tokens.json é inválido e sai com 2', () => {
  const origem = origemMudada((o) => {
    o.primitivos.espaco['4'].$value = '16.';
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: valor inválido em espaco\.4: número inválido\.$/m);
});

test('uma transparência negativa no export é inválida e sai com 2', () => {
  const exportado = exportMudado((t) => {
    t.cor_papel_50.$value.alpha = -0.5;
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: valor inválido em cor\.papel\.50: transparência inválida\.$/m);
});

// --- Controles positivos do lado do export ---

test('controle positivo: um valor mudado no export faz falhar com a linha "diverge"', () => {
  const exportado = exportMudado((t) => {
    t.espaco_4.$value.value = 20.0;
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /^diverge  espaco\.4  tokens\.json: 16  export: 20$/m);
  assert.match(r.saida, /^Resultado: 1 divergência \(0 falta, 0 sobra, 1 diverge\)\.$/m);
});

test('controle positivo: uma cor mudada no export faz falhar com a linha "diverge"', () => {
  const exportado = exportMudado((t) => {
    t.cor_sinal_500.$value.hex = '#f24a1e';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /^diverge  cor\.sinal\.500  tokens\.json: #f24a1d  export: #f24a1e$/m);
  assert.match(r.saida, /^Resultado: 1 divergência \(0 falta, 0 sobra, 1 diverge\)\.$/m);
});

test('controle positivo: uma cor com transparência no export faz falhar com a linha "diverge"', () => {
  const exportado = exportMudado((t) => {
    t.cor_papel_50.$value.alpha = 0.5;
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /^diverge  cor\.papel\.50  tokens\.json: #fbf7f0  export: #fbf7f080$/m);
});

test('controle positivo: um token tirado do export faz falhar com a linha "falta"', () => {
  const exportado = exportMudado((t) => {
    delete t.raio_pilula;
  });
  const r = conferir(ORIGEM, exportado, { lista: listaComTotal(92) });
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /^falta    raio\.pilula  tokens\.json: 999  export: \(ausente\)$/m);
  assert.match(r.saida, /^Resultado: 1 divergência \(1 falta, 0 sobra, 0 diverge\)\.$/m);
});

test('controle positivo: um token acrescentado no export faz falhar com a linha "sobra"', () => {
  const exportado = exportMudado((t) => {
    t.cor_sinal_800 = { $type: 'color', $value: { colorSpace: 'srgb', hex: '#7a1f08' } };
  });
  const r = conferir(ORIGEM, exportado, { lista: listaComTotal(94) });
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /^sobra    cor\.sinal\.800  tokens\.json: \(ausente\)  export: #7a1f08$/m);
  assert.match(r.saida, /^Resultado: 1 divergência \(0 falta, 1 sobra, 0 diverge\)\.$/m);
});

test('controle positivo: um apelido para outro token de mesmo valor faz falhar, com os dois resolvidos', () => {
  const exportado = exportMudado((t) => {
    t.texto_principal.$value = '{Tokens.Tokens.acao_foco}';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(
    r.saida,
    /^diverge  texto\.principal  tokens\.json: \{cor\.tinta\.900\} = #1b1613  export: \{acao\.foco\} = #1b1613$/m,
  );
});

test('um apelido para um token de outro valor mostra os dois valores resolvidos', () => {
  const exportado = exportMudado((t) => {
    t.texto_principal.$value = '{Tokens.Tokens.cor_tinta_500}';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(
    r.saida,
    /^diverge  texto\.principal  tokens\.json: \{cor\.tinta\.900\} = #1b1613  export: \{cor\.tinta\.500\} = #655a51$/m,
  );
});

test('um apelido trocado pelo valor solto diverge, mesmo com a mesma cor', () => {
  const exportado = exportMudado((t) => {
    t.texto_principal.$value = { colorSpace: 'srgb', hex: '#1b1613' };
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(
    r.saida,
    /^diverge  texto\.principal  tokens\.json: \{cor\.tinta\.900\} = #1b1613  export: #1b1613$/m,
  );
});

test('um apelido para um token que não existe aparece como não resolvido', () => {
  const exportado = exportMudado((t) => {
    t.texto_principal.$value = '{Tokens.Tokens.cor_tinta_950}';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(
    r.saida,
    /^diverge  texto\.principal  tokens\.json: \{cor\.tinta\.900\} = #1b1613  export: \{cor\.tinta\.950\} = \(não resolvido\)$/m,
  );
});

test('um apelido para outra coleção do export aparece com o nome cru e não resolvido', () => {
  const exportado = exportMudado((t) => {
    t.texto_principal.$value = '{Outra.Tokens.cor_tinta_900}';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(
    r.saida,
    /^diverge  texto\.principal  .* export: \{Outra\.Tokens\.cor_tinta_900\} = \(não resolvido\)$/m,
  );
});

test('o mesmo apelido quebrado nos dois lados diverge, sem falso verde', () => {
  const origem = origemMudada((o) => {
    o['semantico/claro'].texto.principal.$value = '{cor.tinta.950}';
  });
  const exportado = exportMudado((t) => {
    t.texto_principal.$value = '{Tokens.Tokens.cor_tinta_950}';
  });
  const r = conferir(origem, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(
    r.saida,
    /^diverge  texto\.principal  tokens\.json: \{cor\.tinta\.950\} = \(não resolvido\)  export: \{cor\.tinta\.950\} = \(não resolvido\)$/m,
  );
});

test('o mesmo apelido, quebrado só no tokens.json, diverge', () => {
  const origem = origemMudada((o) => {
    o['semantico/claro'].texto.principal.$value = '{cor.tinta.950}';
  });
  const exportado = exportMudado((t) => {
    t.cor_tinta_950 = { $type: 'color', $value: { hex: '#000000' } };
    t.texto_principal.$value = '{Tokens.Tokens.cor_tinta_950}';
  });
  const r = conferir(origem, exportado, { lista: listaComTotal(94) });
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(
    r.saida,
    /^diverge  texto\.principal  tokens\.json: \{cor\.tinta\.950\} = \(não resolvido\)  export: \{cor\.tinta\.950\} = #000000$/m,
  );
});

test('o mesmo apelido, quebrado só no export, diverge', () => {
  const origem = origemMudada((o) => {
    o.primitivos.cor.tinta['950'] = { $type: 'color', $value: '#000000' };
    o['semantico/claro'].texto.principal.$value = '{cor.tinta.950}';
  });
  const exportado = exportMudado((t) => {
    t.texto_principal.$value = '{Tokens.Tokens.cor_tinta_950}';
  });
  const r = conferir(origem, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(
    r.saida,
    /^diverge  texto\.principal  tokens\.json: \{cor\.tinta\.950\} = #000000  export: \{cor\.tinta\.950\} = \(não resolvido\)$/m,
  );
});

test('um apelido em ciclo termina e aparece como não resolvido', () => {
  const exportado = exportMudado((t) => {
    t.texto_principal.$value = '{Tokens.Tokens.texto_link}';
    t.texto_link.$value = '{Tokens.Tokens.texto_principal}';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /^diverge  texto\.link  .* export: \{texto\.principal\} = \(não resolvido\)$/m);
});

test('uma cadeia de apelidos mais longa que 64 saltos aparece como não resolvida', () => {
  const exportado = exportMudado((t) => {
    t.cadeia_0 = { $type: 'color', $value: '{Tokens.Tokens.cor_papel_50}' };
    for (let i = 1; i <= 70; i += 1) {
      t[`cadeia_${i}`] = { $type: 'color', $value: `{Tokens.Tokens.cadeia_${i - 1}}` };
    }
  });
  const r = conferir(ORIGEM, exportado, { lista: listaComTotal(93 + 71) });
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /^sobra    cadeia\.1  tokens\.json: \(ausente\)  export: \{cadeia\.0\} = #fbf7f0$/m);
  assert.match(
    r.saida,
    /^sobra    cadeia\.70  tokens\.json: \(ausente\)  export: \{cadeia\.69\} = \(não resolvido\)$/m,
  );
});

test('uma cadeia de exatamente 64 saltos se resolve, e a de 65 não', () => {
  const exportado = exportMudado((t) => {
    t.cadeia_0 = { $type: 'color', $value: '{Tokens.Tokens.cor_papel_50}' };
    for (let i = 1; i <= 64; i += 1) {
      t[`cadeia_${i}`] = { $type: 'color', $value: `{Tokens.Tokens.cadeia_${i - 1}}` };
    }
  });
  const r = conferir(ORIGEM, exportado, { lista: listaComTotal(93 + 65) });
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /^sobra    cadeia\.63  tokens\.json: \(ausente\)  export: \{cadeia\.62\} = #fbf7f0$/m);
  assert.match(
    r.saida,
    /^sobra    cadeia\.64  tokens\.json: \(ausente\)  export: \{cadeia\.63\} = \(não resolvido\)$/m,
  );
});

test('uma medida numa unidade que não é px diverge', () => {
  const exportado = exportMudado((t) => {
    t.espaco_4.$value.unit = 'rem';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /^diverge  espaco\.4  tokens\.json: 16  export: 16rem$/m);
});

test('uma fonte trocada no export diverge', () => {
  const exportado = exportMudado((t) => {
    t.fonte_nome.$value = 'Inter';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(
    r.saida,
    /^diverge  fonte\.nome  tokens\.json: "Bricolage Grotesque"  export: "Inter"$/m,
  );
});

test('um texto do export sem o tipo string em $extensions é recusado com saída 2', () => {
  const exportado = exportMudado((t) => {
    t.fonte_nome.$extensions['ai.storyteller.figcraft'].type = 'boolean';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: token sem \$type: fonte\.nome\.$/m);
});

test('uma medida malformada no export é inválida e sai com 2', () => {
  const exportado = exportMudado((t) => {
    t.espaco_4.$value.value = '16';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: valor inválido em espaco\.4: medida inválida\.$/m);
});

test('uma cor do export que não é objeto é inválida e sai com 2', () => {
  const exportado = exportMudado((t) => {
    t.cor_papel_50.$value = '#fbf7f0';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: valor inválido em cor\.papel\.50: cor não é objeto\.$/m);
});

test('um token do tokens.json sem $type, nem no grupo, é recusado com saída 2', () => {
  const origem = origemMudada((o) => {
    delete o.primitivos.cor.papel['50'].$type;
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: token sem \$type: cor\.papel\.50\.$/m);
});

test('um $type herdado do grupo no tokens.json vale para o token', () => {
  const origem = origemMudada((o) => {
    delete o.primitivos.cor.papel['50'].$type;
    o.primitivos.cor.papel.$type = 'color';
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 0, r.saida + r.erro);
});

test('um $type herdado que o script não conhece é recusado com saída 2', () => {
  const origem = origemMudada((o) => {
    delete o.primitivos.espaco['4'].$type;
    o.primitivos.espaco.$type = 'dimension';
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: tipo não conferido: dimension em espaco\.4\.$/m);
});

test('um dimension do DTCG 2025.10 no tokens.json é recusado com saída 2', () => {
  const origem = origemMudada((o) => {
    o.primitivos.espaco['4'] = { $type: 'dimension', $value: { value: 16, unit: 'px' } };
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: tipo não conferido: dimension em espaco\.4\.$/m);
});

test('um $type do export que o script não conhece é recusado com saída 2', () => {
  const exportado = exportMudado((t) => {
    t.fonte_nome.$type = 'fontFamily';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: tipo não conferido: fontFamily em fonte\.nome\.$/m);
});

test('um token do export sem $type e sem texto é recusado com saída 2', () => {
  const exportado = exportMudado((t) => {
    delete t.espaco_4.$type;
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: token sem \$type: espaco\.4\.$/m);
});

test('um $type do export com caractere de controle sai escapado na recusa', () => {
  const exportado = exportMudado((t) => {
    t.cor_papel_50.$type = 'cor\u001b[31m';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.ok(!r.erro.includes('\u001b'), 'a mensagem não pode trazer o ESC cru');
  assert.match(r.erro, /tipo não conferido: cor\\u001b\[31m em cor\.papel\.50\./);
});

test('uma transparência em texto no export é inválida e sai com 2', () => {
  const exportado = exportMudado((t) => {
    t.cor_papel_50.$value.alpha = '1';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: valor inválido em cor\.papel\.50: transparência inválida\.$/m);
});

test('uma transparência acima de 1 no export é inválida e sai com 2', () => {
  const exportado = exportMudado((t) => {
    t.cor_papel_50.$value.alpha = 1.001;
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: valor inválido em cor\.papel\.50: transparência inválida\.$/m);
});

test('uma transparência pequena no export vira o par final com zero à esquerda', () => {
  const exportado = exportMudado((t) => {
    t.cor_papel_50.$value.alpha = 0.02;
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /^diverge  cor\.papel\.50  tokens\.json: #fbf7f0  export: #fbf7f005$/m);
});

test('um número em hexadecimal no tokens.json é inválido e sai com 2', () => {
  const origem = origemMudada((o) => {
    o.primitivos.espaco['4'].$value = '0x10';
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: valor inválido em espaco\.4: número inválido\.$/m);
});

test('um número com espaço no tokens.json é inválido e sai com 2', () => {
  const origem = origemMudada((o) => {
    o.primitivos.espaco['4'].$value = ' 16';
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: valor inválido em espaco\.4: número inválido\.$/m);
});

test('um número em notação científica no tokens.json é inválido e sai com 2', () => {
  const origem = origemMudada((o) => {
    o.primitivos.espaco['4'].$value = '1.6e1';
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: valor inválido em espaco\.4: número inválido\.$/m);
});

test('um número vazio no tokens.json é inválido e sai com 2', () => {
  const origem = origemMudada((o) => {
    o.primitivos.raio['0'].$value = '';
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: valor inválido em raio\.0: número inválido\.$/m);
});

test('uma lista de fontes com item que não é texto é inválida e sai com 2', () => {
  const origem = origemMudada((o) => {
    o.primitivos.fonte.nome.$value = ['Bricolage Grotesque', 7];
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: valor inválido em fonte\.nome: fonte inválida\.$/m);
});

test('um number do export com o valor em texto é inválido e sai com 2', () => {
  const exportado = exportMudado((t) => {
    t.peso_regular = { $type: 'number', $value: '400' };
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: valor inválido em peso\.regular: número inválido\.$/m);
});

test('um apelido do tokens.json com _ é inválido e sai com 2', () => {
  const origem = origemMudada((o) => {
    o['semantico/claro'].texto.principal.$value = '{cor_tinta_900}';
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: valor inválido em texto\.principal: apelido com _\.$/m);
});

test('uma cor que vira texto com o mesmo hex no export diverge', () => {
  const exportado = exportMudado((t) => {
    t.cor_papel_50 = {
      $extensions: { 'ai.storyteller.figcraft': { type: 'string' } },
      $value: '#fbf7f0',
    };
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /^diverge  cor\.papel\.50  tokens\.json: #fbf7f0  export: "#fbf7f0"$/m);
});

test('um texto do export cujo valor não é texto é inválido e sai com 2', () => {
  const exportado = exportMudado((t) => {
    t.fonte_nome.$value = 7;
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: valor inválido em fonte\.nome: texto que não é string\.$/m);
});

test('um $type do export que não é texto é recusado pelo tipo do valor', () => {
  const exportado = exportMudado((t) => {
    t.cor_papel_50.$type = { nome: 'color' };
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: tipo não conferido: object em cor\.papel\.50\.$/m);
});

test('uma transparência zero no export vira o par final 00', () => {
  const exportado = exportMudado((t) => {
    t.cor_papel_50.$value.alpha = 0;
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /^diverge  cor\.papel\.50  tokens\.json: #fbf7f0  export: #fbf7f000$/m);
});

test('um $type herdado de dois grupos acima vale para o token', () => {
  const origem = origemMudada((o) => {
    for (const token of Object.values(o.primitivos.cor.papel)) delete token.$type;
    o.primitivos.cor.$type = 'color';
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 0, r.saida + r.erro);
});

test('a unidade com separadores de linha, surrogate solto e letras invisíveis sai escapada', () => {
  const exportado = exportMudado((t) => {
    t.espaco_4.$value.unit = 'px\u2028\u2029\ud800\u3164\u115f\u034f\u1160\uffa0';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(
    r.saida,
    /^diverge  espaco\.4  tokens\.json: 16  export: 16px\\u2028\\u2029\\ud800\\u3164\\u115f\\u034f\\u1160\\uffa0$/m,
  );
});

test('dois valores inválidos iguais saem com 2, sem falso verde', () => {
  const origem = origemMudada((o) => {
    o.primitivos.cor.papel['50'].$value = 'papel';
  });
  const exportado = exportMudado((t) => {
    t.cor_papel_50.$value = { hex: 'papel' };
  });
  const r = conferir(origem, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: valor inválido em cor\.papel\.50: cor não é um hex em texto\.$/m);
});

// --- Controles positivos do lado do tokens.json ---

test('controle positivo: um valor mudado no tokens.json faz falhar com a linha "diverge"', () => {
  const origem = origemMudada((o) => {
    o.primitivos.espaco['4'].$value = '20';
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /^diverge  espaco\.4  tokens\.json: 20  export: 16$/m);
});

test('controle positivo: um token acrescentado no tokens.json faz falhar com a linha "falta"', () => {
  const origem = origemMudada((o) => {
    o.primitivos.cor.sinal['800'] = { $type: 'color', $value: '#7A1F08' };
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /^falta    cor\.sinal\.800  tokens\.json: #7a1f08  export: \(ausente\)$/m);
});

test('controle positivo: um apelido do tokens.json para um token que não existe aparece como não resolvido', () => {
  const origem = origemMudada((o) => {
    o['semantico/claro'].texto.principal.$value = '{cor.tinta.950}';
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(
    r.saida,
    /^diverge  texto\.principal  tokens\.json: \{cor\.tinta\.950\} = \(não resolvido\)  export: \{cor\.tinta\.900\} = #1b1613$/m,
  );
});

test('o apelido do tokens.json é resolvido no próprio tokens.json, não no export', () => {
  const origem = origemMudada((o) => {
    o.primitivos.cor.sinal['800'] = { $type: 'color', $value: '#7A1F08' };
    o['semantico/claro'].texto.principal.$value = '{cor.sinal.800}';
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(
    r.saida,
    /^diverge  texto\.principal  tokens\.json: \{cor\.sinal\.800\} = #7a1f08  export: \{cor\.tinta\.900\} = #1b1613$/m,
  );
});

test('uma lista de fontes no tokens.json vira um texto com vírgulas', () => {
  const origem = origemMudada((o) => {
    o.primitivos.fonte.nome.$value = ['Bricolage Grotesque', 'sans-serif'];
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(
    r.saida,
    /^diverge  fonte\.nome  tokens\.json: "Bricolage Grotesque, sans-serif"  export: "Bricolage Grotesque"$/m,
  );
});

// --- Saída para o terminal ---

test('um nome do export com caractere de controle é recusado com saída 2, escapado', () => {
  const exportado = exportMudado((t) => {
    t['cor_\u001b[31mx'] = { $type: 'color', $value: { hex: '#000000' } };
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.ok(!r.erro.includes('\u001b'), 'a mensagem não pode trazer o ESC cru');
  assert.match(r.erro, /export: nome fora do padrão: cor_\\u001b\[31mx\./);
});

test('um nome do export com crases e menção é recusado com saída 2', () => {
  const exportado = exportMudado((t) => {
    t['x```@alguem'] = { $type: 'color', $value: { hex: '#000000' } };
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: nome fora do padrão: x```@alguem\.$/m);
});

// Uma cerca de código só fecha numa linha que começa com três crases, e toda linha da saída
// começa com um texto do script: a crase não fecha o bloco e sai como está.
test('a crase de um valor sai como está, porque nenhuma linha da saída começa com ela', () => {
  const exportado = exportMudado((t) => {
    t.fonte_nome.$value = '```';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /^diverge  fonte\.nome  tokens\.json: "Bricolage Grotesque"  export: "```"$/m);
});

test('os seletores de variação (mongóis, U+FE00 a U+FE0F e U+E0100 a U+E01EF) saem escapados', () => {
  const exportado = exportMudado((t) => {
    t.fonte_nome.$value = 'A\u180b\u180f\ufe00\ufe0f\u{e0100}\u{e01ef}B';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /export: "A\\u180b\\u180f\\ufe00\\ufe0f\\u\{e0100\}\\u\{e01ef\}B"$/m);
});

test('um nome do tokens.json com marca de direção do texto é recusado com saída 2', () => {
  const origem = origemMudada((o) => {
    o.primitivos.cor['papel\u202ex'] = { $type: 'color', $value: '#FFFFFF' };
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.ok(!r.erro.includes('\u202e'), 'a mensagem não pode trazer o RLO cru');
  assert.match(r.erro, /tokens\.json: nome fora do padrão: cor\.papel\\u202ex\./);
});

test('um valor com controles e marcas invisíveis sai escapado', () => {
  const exportado = exportMudado((t) => {
    t.fonte_nome.$value = 'A\u001b\u009b\u202e\u2060\u{E0041}B';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /export: "A\\u001b\\u009b\\u202e\\u2060\\u\{e0041\}B"$/m);
});

test('o apelido do export para outra coleção sai com o nome escapado', () => {
  const exportado = exportMudado((t) => {
    t.texto_principal.$value = '{Outra.\u001b[31m}';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.ok(!r.saida.includes('\u001b'), 'a saída não pode trazer o ESC cru');
  assert.match(r.saida, /export: \{Outra\.\\u001b\[31m\} = \(não resolvido\)$/m);
});

test('o caminho dentro da pasta pessoal sai com ~, sem o nome do usuário', () => {
  const r = conferir(ORIGEM, EXPORT, { env: { HOME: dirname(EXPORT) } });
  assert.equal(r.status, 0, r.saida + r.erro);
  assert.match(
    r.saida,
    /^Conferência dos tokens: ~\/tokens-origem\.json × ~\/tokens-figcraft\.dtcg\.json, com a lista ~\/tokens-figcraft\.variaveis\.json$/m,
  );
});

test('uma chave __proto__ no export não contamina os objetos do script', () => {
  const texto = '{"Tokens":{"Tokens":{"__proto__":{"$type":"color","$value":{"hex":"#000000"}}}}}';
  const exportado = arquivoTemporario('export.json', texto);
  const r = conferir(ORIGEM, exportado, { lista: listaComTotal(1) });
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /^sobra    \.\.proto\.\.  tokens\.json: \(ausente\)  export: #000000$/m);
});

test('a pasta pessoal com barra no fim também sai como ~', () => {
  const r = conferir(ORIGEM, EXPORT, { env: { HOME: `${dirname(EXPORT)}/` } });
  assert.equal(r.status, 0, r.saida + r.erro);
  assert.match(
    r.saida,
    /^Conferência dos tokens: ~\/tokens-origem\.json × ~\/tokens-figcraft\.dtcg\.json, com a lista ~\/tokens-figcraft\.variaveis\.json$/m,
  );
});

// --- Entrada recusada (saída 2) ---

test('um export sem a coleção Tokens e o grupo Tokens é recusado com saída 2', () => {
  const exportado = arquivoTemporario('export.json', JSON.stringify({ Outra: {} }));
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /coleção "Tokens", grupo "Tokens"/);
});

test('um export com outra coleção além de Tokens é recusado com saída 2', () => {
  const exportado = exportMudado((t, dados) => {
    dados.Outra = { Tokens: {} };
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /sobrou Outra/);
});

test('um token na raiz da coleção Tokens, fora do grupo, é recusado com saída 2', () => {
  const exportado = exportMudado((t, dados) => {
    dados.Tokens.cor_x = { $type: 'color', $value: { hex: '#000000' } };
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /sobrou cor_x/);
});

test('um token num subgrupo do grupo Tokens é recusado com saída 2', () => {
  const exportado = exportMudado((t) => {
    t.sub = { cor_x: { $type: 'color', $value: { hex: '#000000' } } };
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /export: estrutura inesperada em sub\./);
});

test('um export com mais de um modo é recusado com saída 2', () => {
  const exportado = exportMudado((t, dados) => {
    dados.Tokens.$extensions['ai.storyteller.figcraft'].modes = ['Default', 'Escuro'];
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /só o modo padrão é conferido/);
});

test('um export com os modos fora de uma lista é recusado com saída 2', () => {
  const exportado = exportMudado((t, dados) => {
    dados.Tokens.$extensions['ai.storyteller.figcraft'].modes = 'Default,Escuro';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: os modos da coleção não vêm numa lista\.$/m);
});

test('um apelido do tokens.json sem $type, nem no grupo, é recusado com saída 2', () => {
  const origem = origemMudada((o) => {
    delete o['semantico/claro'].texto.principal.$type;
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: token sem \$type: texto\.principal\.$/m);
});

test('um apelido do tokens.json com um $type que o script não confere é recusado com saída 2', () => {
  const origem = origemMudada((o) => {
    o['semantico/claro'].texto.principal.$type = 'shadow';
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: tipo não conferido: shadow em texto\.principal\.$/m);
});

test('um apelido do export sem $type é recusado com saída 2', () => {
  const exportado = exportMudado((t) => {
    delete t.texto_principal.$type;
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: token sem \$type: texto\.principal\.$/m);
});

test('um apelido do export com um $type que o script não confere é recusado com saída 2', () => {
  const exportado = exportMudado((t) => {
    t.texto_principal.$type = 'shadow';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: tipo não conferido: shadow em texto\.principal\.$/m);
});

test('um texto do export com $type string, mesmo marcado, é recusado com saída 2', () => {
  const exportado = exportMudado((t) => {
    t.fonte_nome.$type = 'string';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: tipo não conferido: string em fonte\.nome\.$/m);
});

test('um apelido do export com $type string é recusado com saída 2', () => {
  const exportado = exportMudado((t) => {
    t.texto_principal.$type = 'string';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: tipo não conferido: string em texto\.principal\.$/m);
});

test('um apelido do tokens.json com $type string é recusado com saída 2', () => {
  const origem = origemMudada((o) => {
    o['semantico/claro'].texto.principal.$type = 'string';
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: tipo não conferido: string em texto\.principal\.$/m);
});

test('o $type na raiz do tokens.json não é herdado pelos tokens', () => {
  const origem = origemMudada((o) => {
    o.$type = 'color';
    delete o.primitivos.cor.papel['50'].$type;
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: token sem \$type: cor\.papel\.50\.$/m);
});

test('o $type no grupo Tokens do export não é herdado pelos tokens', () => {
  const exportado = exportMudado((t) => {
    t.$type = 'dimension';
    delete t.espaco_4.$type;
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: token sem \$type: espaco\.4\.$/m);
});

test('um $root no grupo Tokens do export é recusado com saída 2', () => {
  const exportado = exportMudado((t) => {
    t.$root = { $type: 'color', $value: { hex: '#123456' } };
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: chave com \$ fora do formato: Tokens\.Tokens\.\$root\.$/m);
});

test('um $root na coleção Tokens do export é recusado com saída 2', () => {
  const exportado = exportMudado((t, dados) => {
    dados.Tokens.$root = { $type: 'color', $value: { hex: '#123456' } };
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: chave com \$ fora do formato: Tokens\.\$root\.$/m);
});

test('um $root na raiz do export é recusado com saída 2', () => {
  const exportado = exportMudado((t, dados) => {
    dados.$root = { $type: 'color', $value: { hex: '#123456' } };
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: chave com \$ fora do formato: \$root\.$/m);
});

test('um export com os modos nulos é recusado com saída 2', () => {
  const exportado = exportMudado((t, dados) => {
    dados.Tokens.$extensions['ai.storyteller.figcraft'].modes = null;
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: os modos da coleção não vêm numa lista\.$/m);
});

test('um $root na raiz do tokens.json é recusado com saída 2', () => {
  const origem = origemMudada((o) => {
    o.$root = { $type: 'color', $value: '#123456' };
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: chave com \$ fora do formato: \$root\.$/m);
});

test('um token do conjunto movimento também passa pelas regras de nome', () => {
  const origem = origemMudada((o) => {
    o.movimento.curva.saida_lenta = { $type: 'cubicBezier', $value: [0, 0, 1, 1] };
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: nome com _ não se normaliza: curva\.saida_lenta\.$/m);
});

test('um export sem tokens é recusado com saída 2', () => {
  const exportado = arquivoTemporario('export.json', '{"Tokens":{"Tokens":{}}}');
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /export: nenhum token para conferir/);
});

test('um tokens.json sem tokens é recusado com saída 2', () => {
  const origem = arquivoTemporario('tokens.json', '{"primitivos":{}}');
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /tokens\.json: nenhum token para conferir/);
});

test('um conjunto do tokens.json que o script não conhece é recusado com saída 2', () => {
  const origem = origemMudada((o) => {
    o['semantico/escuro'] = o['semantico/claro'];
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /conjunto não previsto: semantico\/escuro/);
});

test('um nome do tokens.json com _ é recusado com saída 2', () => {
  const origem = origemMudada((o) => {
    o.primitivos.cor.papel_claro = { $type: 'color', $value: '#FFFFFF' };
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /nome com _ não se normaliza: cor\.papel_claro/);
});

test('o mesmo nome em dois conjuntos do tokens.json é recusado com saída 2', () => {
  const origem = origemMudada((o) => {
    o['semantico/claro'].cor = { papel: { 50: { $type: 'color', $value: '#FBF7F0' } } };
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /dois tokens viram a mesma chave depois da normalização: cor\.papel\.50/);
});

test('um tokens.json com grupos fundos demais é recusado com saída 2', () => {
  const origem = origemMudada((o) => {
    let grupo = o.primitivos;
    for (let i = 0; i < 40; i += 1) {
      grupo.g = {};
      grupo = grupo.g;
    }
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /grupos fundos demais/);
});

test('um tokens.json com um valor solto no lugar de um grupo é recusado com saída 2', () => {
  const origem = origemMudada((o) => {
    o.primitivos.cor.solto = 'x';
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /estrutura inesperada em cor\.solto/);
});

test('um token $root dentro de um grupo do tokens.json é recusado com saída 2', () => {
  const origem = origemMudada((o) => {
    o.primitivos.cor.papel.$root = { $type: 'color', $value: '#123456' };
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: chave com \$ fora do formato: cor\.papel\.\$root\.$/m);
});

test('um token com um token dentro no tokens.json é recusado com saída 2', () => {
  const origem = origemMudada((o) => {
    o.primitivos.cor.papel['50'].sombra = { $type: 'color', $value: '#000000' };
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: token com um filho fora do formato: cor\.papel\.50\.sombra\.$/m);
});

test('um token do export com uma chave fora do formato é recusado com saída 2', () => {
  const exportado = exportMudado((t) => {
    t.cor_papel_50.sombra = { $type: 'color', $value: { hex: '#000000' } };
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: token com um filho fora do formato: cor_papel_50\.sombra\.$/m);
});

test('um argumento desconhecido mostra o uso e sai com 2', () => {
  const r = rodar(['--origem', ORIGEM, '--export', EXPORT, '--lista', LISTA, '--outra', 'x']);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^Uso: node processo\/scripts\/conferir-tokens\.mjs/m);
});

test('um arquivo que não é JSON válido é recusado com saída 2, sem mostrar o conteúdo', () => {
  const exportado = arquivoTemporario('export.json', '{ "Tokens": SEGREDO');
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /não é JSON válido/);
  assert.ok(!r.erro.includes('SEGREDO'), 'a mensagem não pode trazer trecho do arquivo');
});

test('um caminho sem a extensão .json é recusado com saída 2, sem ler o arquivo', () => {
  const exportado = arquivoTemporario('export.txt', '{}');
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /precisa terminar em \.json/);
});

test('um link simbólico é recusado com saída 2', () => {
  const link = join(PASTA, 'link.json');
  symlinkSync(EXPORT, link);
  const r = conferir(ORIGEM, link);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /não é um arquivo comum/);
});

test('um FIFO com nome .json é recusado com saída 2, sem travar', () => {
  const fifo = join(PASTA, 'fifo.json');
  const criar = spawnSync('mkfifo', [fifo]);
  assert.equal(criar.status, 0, 'o mkfifo precisa existir para este teste');
  const r = conferir(ORIGEM, fifo);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /não é um arquivo comum/);
});

test('um arquivo maior que 1 MiB é recusado com saída 2', () => {
  const exportado = arquivoTemporario('export.json', `{"x":"${'a'.repeat(1024 * 1024)}"}`);
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /maior que 1 MiB/);
});

test('sem --origem, mostra o uso e sai com 2', () => {
  const r = rodar(['--export', EXPORT]);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^Uso: node processo\/scripts\/conferir-tokens\.mjs/m);
});

// --- A lista das variáveis (--lista) ---

test('a conferência conta as variáveis da coleção Tokens na lista e mostra a contagem', () => {
  const r = conferir(ORIGEM, EXPORT);
  assert.equal(r.status, 0, r.saida + r.erro);
  assert.match(r.saida, /^Contagem conferida: 93 variáveis na coleção e 93 tokens no export\.$/m);
});

test('sem --lista, mostra o uso e sai com 2, sem conferir', () => {
  const r = rodar(['--origem', ORIGEM, '--export', EXPORT]);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^Uso: node processo\/scripts\/conferir-tokens\.mjs/m);
  assert.equal(r.saida, '');
});

test('controle positivo: uma variável que o export deixou de fora, como na colisão de nomes, sai com 2', () => {
  const lista = listaMudada((meta) => {
    const colecao = Object.values(meta.variableCollections)[0];
    meta.variables['VariableID:99'] = {
      id: 'VariableID:99',
      name: 'Tokens/cor_papel_50',
      resolvedType: 'COLOR',
      variableCollectionId: colecao.id,
    };
  });
  const r = conferir(ORIGEM, EXPORT, { lista });
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(
    r.erro,
    /^export: 93 tokens, mas a coleção Tokens tem 94 variáveis; o export deixou alguma de fora\.$/m,
  );
});

test('controle positivo: um export com um token a menos que a lista sai com 2', () => {
  const exportado = exportMudado((t) => {
    delete t.cor_papel_50;
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(
    r.erro,
    /^export: 92 tokens, mas a coleção Tokens tem 93 variáveis; o export deixou alguma de fora\.$/m,
  );
});

test('controle positivo: um export com um token a mais que a lista sai com 2', () => {
  const exportado = exportMudado((t) => {
    t.cor_sinal_800 = { $type: 'color', $value: { colorSpace: 'srgb', components: [0, 0, 0], hex: '#7a1f08' } };
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(
    r.erro,
    /^export: 94 tokens, mas a coleção Tokens tem 93 variáveis; o export tem tokens a mais\.$/m,
  );
});

test('uma variável de outra coleção na lista não entra na contagem', () => {
  const lista = listaMudada((meta) => {
    meta.variableCollections.outra = { id: 'outra', name: 'Outra', modes: [] };
    meta.variables['VariableID:99'] = { id: 'VariableID:99', name: 'x', variableCollectionId: 'outra' };
  });
  const r = conferir(ORIGEM, EXPORT, { lista });
  assert.equal(r.status, 0, r.saida + r.erro);
});

test('uma lista sem a coleção Tokens sai com 2', () => {
  const lista = listaMudada((meta) => {
    for (const colecao of Object.values(meta.variableCollections)) colecao.name = 'Outra';
  });
  const r = conferir(ORIGEM, EXPORT, { lista });
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^lista: precisa ter uma coleção Tokens, e tem 0\.$/m);
});

test('uma lista sem as variáveis sai com 2 e diz o que falta', () => {
  const lista = listaMudada((meta) => {
    delete meta.variables;
  });
  const r = conferir(ORIGEM, EXPORT, { lista });
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^lista: precisa ter meta\.variableCollections e meta\.variables/m);
});

test('uma lista com duas coleções Tokens sai com 2', () => {
  const lista = listaMudada((meta) => {
    meta.variableCollections.outra = { id: 'outra', name: 'Tokens', modes: [] };
  });
  const r = conferir(ORIGEM, EXPORT, { lista });
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^lista: precisa ter uma coleção Tokens, e tem 2\.$/m);
});

test('uma lista que não é o variable.export no formato json sai com 2', () => {
  const r = conferir(ORIGEM, EXPORT, { lista: EXPORT });
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^lista: precisa ter meta\.variableCollections e meta\.variables/m);
});

// --- Rodada 3 da revisão da Lead ---

test('um --export repetido sai com 2, em vez de valer só o último', () => {
  const r = rodar(['--origem', ORIGEM, '--export', EXPORT, '--export', EXPORT, '--lista', LISTA]);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^Uso: node processo\/scripts\/conferir-tokens\.mjs/m);
});

test('um --origem repetido sai com 2', () => {
  const r = rodar(['--origem', ORIGEM, '--origem', ORIGEM, '--export', EXPORT, '--lista', LISTA]);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^Uso: node processo\/scripts\/conferir-tokens\.mjs/m);
});

test('um --lista repetido sai com 2', () => {
  const r = rodar(['--origem', ORIGEM, '--export', EXPORT, '--lista', LISTA, '--lista', LISTA]);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^Uso: node processo\/scripts\/conferir-tokens\.mjs/m);
});

test('uma cor do export em Display P3, sem hex, sai com 2', () => {
  const exportado = exportMudado((t) => {
    t.cor_papel_50.$value = { colorSpace: 'display-p3', components: [0.98, 0.97, 0.94], alpha: 1 };
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: valor inválido em cor\.papel\.50: cor sem hex\.$/m);
});

test('um spacing "4px" no tokens.json sai com 2', () => {
  const origem = origemMudada((o) => {
    o.primitivos.espaco['1'].$value = '4px';
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: valor inválido em espaco\.1: número inválido\.$/m);
});

test('uma cor do tokens.json como objeto do DTCG 2025.10 sai com 2', () => {
  const origem = origemMudada((o) => {
    o.primitivos.cor.papel['50'].$value = {
      colorSpace: 'srgb',
      components: [0.984, 0.969, 0.941],
      hex: '#fbf7f0',
    };
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: valor inválido em cor\.papel\.50: cor não é um hex em texto\.$/m);
});

test('um $extensions num token do tokens.json, como o modificador do Tokens Studio, sai com 2', () => {
  const origem = origemMudada((o) => {
    o.primitivos.cor.papel['50'].$extensions = {
      'studio.tokens': { modify: { type: 'alpha', value: '0.5', space: 'srgb' } },
    };
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: \$extensions num token não é conferido: cor\.papel\.50\.$/m);
});

test('uma medida do export sem unit sai com 2', () => {
  const exportado = exportMudado((t) => {
    t.espaco_4.$value = { value: 16 };
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: valor inválido em espaco\.4: medida inválida\.$/m);
});

test('um número infinito no tokens.json (1e400) sai com 2', () => {
  // JSON.stringify não escreve um infinito: a marca vira o texto 1e400, que o JSON.parse lê como Infinity.
  const dados = JSON.parse(readFileSync(ORIGEM, 'utf8'));
  dados.primitivos.espaco['4'].$value = 'MARCA';
  const origem = arquivoTemporario('tokens.json', JSON.stringify(dados).replace('"MARCA"', '1e400'));
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: valor inválido em espaco\.4: número inválido\.$/m);
});

// O erro inesperado vem de um toLowerCase que falha, posto antes do script pelo --import: o script
// não tem gancho de teste, e ele só chama o toLowerCase ao ler as cores, dentro da conferência. O
// ESC na mensagem confere que ela sai escapada.
test('um erro inesperado sai com 2 e com a mensagem escapada', () => {
  const falha =
    "String.prototype.toLowerCase = function () { throw new TypeError('falha \u001b[31m de teste'); };";
  const r = spawnSync(
    process.execPath,
    ['--import', `data:text/javascript,${encodeURIComponent(falha)}`, SCRIPT, '--origem', ORIGEM, '--export', EXPORT, '--lista', LISTA],
    { encoding: 'utf8', timeout: 10_000 },
  );
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.ok(!r.stderr.includes('\u001b'), 'a mensagem não pode trazer o ESC cru');
  assert.match(r.stderr, /^erro inesperado: falha \\u001b\[31m de teste$/m);
});

// --- Rodada 3, depois da revisão do code-reviewer e do test-engineer ---

test('um $extensions num apelido do tokens.json sai com 2', () => {
  const origem = origemMudada((o) => {
    o['semantico/claro'].texto.principal.$extensions = {
      'studio.tokens': { modify: { type: 'alpha', value: '0.5', space: 'srgb' } },
    };
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: \$extensions num token não é conferido: texto\.principal\.$/m);
});

test('um $extensions de outra ferramenta num token do tokens.json também sai com 2', () => {
  const origem = origemMudada((o) => {
    o.primitivos.cor.papel['50'].$extensions = { 'com.exemplo': {} };
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: \$extensions num token não é conferido: cor\.papel\.50\.$/m);
});

test('um número em texto grande demais no tokens.json (infinito) sai com 2', () => {
  const origem = origemMudada((o) => {
    o.primitivos.espaco['4'].$value = `1${'0'.repeat(400)}`;
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: valor inválido em espaco\.4: número inválido\.$/m);
});

test('uma medida infinita no export (1e400) sai com 2', () => {
  const dados = JSON.parse(readFileSync(EXPORT, 'utf8'));
  dados.Tokens.Tokens.espaco_4.$value.value = 'MARCA';
  const exportado = arquivoTemporario('export.json', JSON.stringify(dados).replace('"MARCA"', '1e400'));
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: valor inválido em espaco\.4: medida inválida\.$/m);
});

test('um number infinito no export (1e400) sai com 2', () => {
  const dados = JSON.parse(readFileSync(EXPORT, 'utf8'));
  dados.Tokens.Tokens.peso_regular = { $type: 'number', $value: 'MARCA' };
  const exportado = arquivoTemporario('export.json', JSON.stringify(dados).replace('"MARCA"', '1e400'));
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: valor inválido em peso\.regular: número inválido\.$/m);
});

test('controle positivo: uma lista sem o id da coleção e sem o da variável sai com 2, sem falso verde', () => {
  const lista = listaMudada((meta) => {
    for (const colecao of Object.values(meta.variableCollections)) delete colecao.id;
    for (const variavel of Object.values(meta.variables)) delete variavel.variableCollectionId;
  });
  const r = conferir(ORIGEM, EXPORT, { lista });
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^lista: a coleção Tokens não tem id\.$/m);
});

test('uma lista sem as coleções sai com 2 e diz o que falta', () => {
  const lista = listaMudada((meta) => {
    delete meta.variableCollections;
  });
  const r = conferir(ORIGEM, EXPORT, { lista });
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^lista: precisa ter meta\.variableCollections e meta\.variables/m);
});

test('a lista com um caminho sem .json é recusada com o rótulo lista', () => {
  const lista = arquivoTemporario('variaveis.txt', '{}');
  const r = conferir(ORIGEM, EXPORT, { lista });
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^lista: o caminho precisa terminar em \.json/m);
});

test('um número em texto negativo grande demais no tokens.json (infinito negativo) sai com 2', () => {
  const origem = origemMudada((o) => {
    o.primitivos.espaco['4'].$value = `-1${'0'.repeat(400)}`;
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^tokens\.json: valor inválido em espaco\.4: número inválido\.$/m);
});

test('uma medida infinita negativa no export (-1e400) sai com 2', () => {
  const dados = JSON.parse(readFileSync(EXPORT, 'utf8'));
  dados.Tokens.Tokens.espaco_4.$value.value = 'MARCA';
  const exportado = arquivoTemporario('export.json', JSON.stringify(dados).replace('"MARCA"', '-1e400'));
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^export: valor inválido em espaco\.4: medida inválida\.$/m);
});

test('um argumento solto, sem --, mostra o uso e sai com 2', () => {
  const r = rodar(['--origem', ORIGEM, '--export', EXPORT, '--lista', LISTA, 'sobra']);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^Uso: node processo\/scripts\/conferir-tokens\.mjs/m);
});
