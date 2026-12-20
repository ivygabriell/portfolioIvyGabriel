// Testes da conferência dos tokens entre o tokens.json e o export dtcg do FigCraft (issue #95).
// Rode com: node --test processo/scripts/conferir-tokens.test.mjs
// A fixture tests/fixtures/tokens-figcraft.dtcg.json é o export real do arquivo do desenho
// (variable.export com {"format":"dtcg"}), só reformatado pelo Prettier.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, readFileSync, writeFileSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, '..', '..');
const SCRIPT = join(AQUI, 'conferir-tokens.mjs');
const ORIGEM = join(RAIZ, 'processo', 'telas', 'tokens.json');
const EXPORT = join(RAIZ, 'tests', 'fixtures', 'tokens-figcraft.dtcg.json');

function conferir(origem, exportado) {
  const r = spawnSync(process.execPath, [SCRIPT, '--origem', origem, '--export', exportado], {
    encoding: 'utf8',
    timeout: 10_000,
  });
  return { status: r.status, saida: r.stdout, erro: r.stderr };
}

// Uma cópia do export real, com uma mudança feita pelo teste, numa pasta temporária.
function exportMudado(mudar) {
  const dados = JSON.parse(readFileSync(EXPORT, 'utf8'));
  mudar(dados.Tokens.Tokens);
  const arquivo = join(mkdtempSync(join(tmpdir(), 'tokens-')), 'export.json');
  writeFileSync(arquivo, JSON.stringify(dados));
  return arquivo;
}

function arquivoTemporario(nome, conteudo) {
  const arquivo = join(mkdtempSync(join(tmpdir(), 'tokens-')), nome);
  writeFileSync(arquivo, conteudo);
  return arquivo;
}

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

test('controle positivo: um apelido apontando para outro token faz falhar, com os dois resolvidos', () => {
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

test('um apelido em ciclo termina e aparece como não resolvido', () => {
  const exportado = exportMudado((t) => {
    t.texto_principal.$value = '{Tokens.Tokens.texto_link}';
    t.texto_link.$value = '{Tokens.Tokens.texto_principal}';
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /^diverge  texto\.link  .* export: \{texto\.principal\} = \(não resolvido\)$/m);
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

test('o nome com caractere de controle sai escapado, sem chegar cru ao terminal', () => {
  const exportado = exportMudado((t) => {
    t['cor_\u001b[31mx'] = { $type: 'color', $value: { hex: '#000000' } };
  });
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.ok(!r.saida.includes('\u001b'), 'a saída não pode trazer o ESC cru');
  assert.match(r.saida, /^sobra    cor\.\\u001b\[31mx  /m);
});

test('um export sem a coleção Tokens e o grupo Tokens é recusado com saída 2', () => {
  const exportado = arquivoTemporario('export.json', JSON.stringify({ Outra: {} }));
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /coleção "Tokens", grupo "Tokens"/);
});

test('um arquivo que não é JSON válido é recusado com saída 2', () => {
  const exportado = arquivoTemporario('export.json', '{ "Tokens": ');
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /não é JSON válido/);
});

test('um caminho sem a extensão .json é recusado com saída 2, sem ler o arquivo', () => {
  const exportado = arquivoTemporario('export.txt', '{}');
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 2, r.saida + r.erro);
  assert.match(r.erro, /precisa terminar em \.json/);
});

test('um link simbólico é recusado com saída 2', () => {
  const link = join(mkdtempSync(join(tmpdir(), 'tokens-')), 'link.json');
  symlinkSync(EXPORT, link);
  const r = conferir(ORIGEM, link);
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
  const r = spawnSync(process.execPath, [SCRIPT, '--export', EXPORT], {
    encoding: 'utf8',
    timeout: 10_000,
  });
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /^Uso: node processo\/scripts\/conferir-tokens\.mjs/m);
});

test('uma chave __proto__ no export não contamina os objetos do script', () => {
  const dados = JSON.parse(readFileSync(EXPORT, 'utf8'));
  const texto = JSON.stringify(dados).replace(
    '"Tokens":{"acao_desativada_fundo"',
    '"Tokens":{"__proto__":{"$type":"color","$value":{"hex":"#000000"}},"acao_desativada_fundo"',
  );
  const exportado = arquivoTemporario('export.json', texto);
  const r = conferir(ORIGEM, exportado);
  assert.equal(r.status, 1, r.saida + r.erro);
  assert.match(r.saida, /^sobra    \.\.proto\.\.  tokens\.json: \(ausente\)  export: #000000$/m);
});
