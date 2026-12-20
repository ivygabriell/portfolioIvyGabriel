// Testes da conferência dos tokens entre o tokens.json e o export dtcg do FigCraft (issue #95).
// Rode com: node --test processo/scripts/conferir-tokens.test.mjs
//
// As duas fixtures ficam congeladas em tests/fixtures/, para o teste medir só o script:
// - tokens-figcraft.dtcg.json: o export real do arquivo do desenho (variable.export com
//   {"format":"dtcg"}), de 2026-12-20, só reformatado pelo Prettier;
// - tokens-origem.json: a cópia do processo/telas/tokens.json do mesmo dia.
// Conferir os tokens vivos é o passo do Designer (processo/agentes/designer.md), não deste teste.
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

const conferir = (origem, exportado, env) =>
  rodar(['--origem', origem, '--export', exportado], env);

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
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /^falta    raio\.pilula  tokens\.json: 999  export: \(ausente\)$/m);
  assert.match(r.saida, /^Resultado: 1 divergência \(1 falta, 0 sobra, 0 diverge\)\.$/m);
});

test('controle positivo: um token acrescentado no export faz falhar com a linha "sobra"', () => {
  const exportado = exportMudado((t) => {
    t.cor_sinal_800 = { $type: 'color', $value: { colorSpace: 'srgb', hex: '#7a1f08' } };
  });
  const r = conferir(ORIGEM, exportado);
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
  const r = conferir(origem, exportado);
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
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /^sobra    cadeia\.1  tokens\.json: \(ausente\)  export: \{cadeia\.0\} = #fbf7f0$/m);
  assert.match(
    r.saida,
    /^sobra    cadeia\.70  tokens\.json: \(ausente\)  export: \{cadeia\.69\} = \(não resolvido\)$/m,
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

test('um texto do export sem o tipo string em $extensions é inválido e diverge', () => {
  const exportado = exportMudado((t) => {
    t.fonte_nome.$extensions['ai.storyteller.figcraft'].type = 'boolean';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(
    r.saida,
    /^diverge  fonte\.nome  tokens\.json: "Bricolage Grotesque"  export: \(inválido: texto sem o tipo string\)$/m,
  );
});

test('uma medida malformada no export é inválida e diverge', () => {
  const exportado = exportMudado((t) => {
    t.espaco_4.$value.value = '16';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /^diverge  espaco\.4  tokens\.json: 16  export: \(inválido: medida inválida\)$/m);
});

test('uma cor do export que não é objeto é inválida e diverge', () => {
  const exportado = exportMudado((t) => {
    t.cor_papel_50.$value = '#fbf7f0';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(
    r.saida,
    /^diverge  cor\.papel\.50  tokens\.json: #fbf7f0  export: \(inválido: cor não é objeto\)$/m,
  );
});

test('um token do tokens.json sem $type aparece como inválido, sem "undefined"', () => {
  const origem = origemMudada((o) => {
    delete o.primitivos.cor.papel['50'].$type;
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(
    r.saida,
    /^diverge  cor\.papel\.50  tokens\.json: \(inválido: token sem \$type\)  export: #fbf7f0$/m,
  );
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

test('um apelido do tokens.json com _ é inválido e diverge', () => {
  const origem = origemMudada((o) => {
    o['semantico/claro'].texto.principal.$value = '{cor_tinta_900}';
  });
  const r = conferir(origem, EXPORT);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(
    r.saida,
    /^diverge  texto\.principal  tokens\.json: \(inválido: apelido com _\)  export: /m,
  );
});

test('um $type do export com caractere de controle sai escapado', () => {
  const exportado = exportMudado((t) => {
    t.cor_papel_50.$type = 'cor\u001b[31m';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.ok(!r.saida.includes('\u001b'), 'a saída não pode trazer o ESC cru');
  assert.match(r.saida, /export: \(inválido: tipo não conferido: cor\\u001b\[31m\)$/m);
});

test('dois valores inválidos iguais ainda divergem', () => {
  const origem = origemMudada((o) => {
    o.primitivos.cor.papel['50'].$value = 'papel';
  });
  const exportado = exportMudado((t) => {
    t.cor_papel_50.$value = { hex: 'papel' };
  });
  const r = conferir(origem, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(
    r.saida,
    /^diverge  cor\.papel\.50  tokens\.json: \(inválido: cor sem hex\)  export: \(inválido: cor sem hex\)$/m,
  );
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
  assert.match(r.erro, /export: nome fora do padrão: x\\u0060\\u0060\\u0060@alguem\./);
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

test('um valor com controles, marcas invisíveis e crases sai escapado', () => {
  const exportado = exportMudado((t) => {
    t.fonte_nome.$value = 'A\u001b\u009b\u202e\u2060\u{E0041}`B';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(
    r.saida,
    /export: "A\\u001b\\u009b\\u202e\\u2060\\u\{e0041\}\\u0060B"$/m,
  );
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
  const r = conferir(ORIGEM, EXPORT, { HOME: dirname(EXPORT) });
  assert.equal(r.status, 0, r.saida + r.erro);
  assert.match(
    r.saida,
    /^Conferência dos tokens: ~\/tokens-origem\.json × ~\/tokens-figcraft\.dtcg\.json$/m,
  );
});

test('uma chave __proto__ no export não contamina os objetos do script', () => {
  const texto = '{"Tokens":{"Tokens":{"__proto__":{"$type":"color","$value":{"hex":"#000000"}}}}}';
  const exportado = arquivoTemporario('export.json', texto);
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /^sobra    \.\.proto\.\.  tokens\.json: \(ausente\)  export: #000000$/m);
});

test('a pasta pessoal com barra no fim também sai como ~', () => {
  const r = conferir(ORIGEM, EXPORT, { HOME: `${dirname(EXPORT)}/` });
  assert.equal(r.status, 0, r.saida + r.erro);
  assert.match(r.saida, /× ~\/tokens-figcraft\.dtcg\.json$/m);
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

test('sem os dois argumentos, mostra o uso e sai com 2', () => {
  const r = rodar(['--export', EXPORT]);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /^Uso: node processo\/scripts\/conferir-tokens\.mjs/m);
});
