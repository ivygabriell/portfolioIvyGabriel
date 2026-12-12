#!/usr/bin/env node
// Buscas que completam o ESLint e o gitleaks (CONSTRAINTS.md), nos arquivos do Git e
// nos novos ainda fora dele:
//   - set:html num .astro ("Texto como texto");
//   - comentário que tira linhas da cobertura, do istanbul, do v8 ou do c8 (piso);
//   - comentário que pede ao gitleaks para ignorar a linha (piso);
//   - um .gitleaksignore (piso: nenhuma entrada nova);
//   - <script> de .astro com atributo ou com algo além de import ("Cobertura");
//   - arquivo rastreado pelo Git numa pasta gerada, que o .gitleaks.toml deixa de
//     fora também no histórico ("Segredos");
//   - configuração fora da raiz (ESLint, Prettier, TypeScript, npm, Vitest, Astro,
//     .gitleaksignore, .gitattributes e .editorconfig), que muda ou desliga uma
//     verificação;
//   - link simbólico, rastreado (modo 120000) ou novo: aponta para fora do que as
//     verificações leem, e não é seguido;
//   - telefone, link do WhatsApp com número ou e-mail fora da lista em qualquer
//     arquivo de texto, inclusive os que o gitleaks pula por padrão ("Segredos"; as
//     expressões são as do .gitleaks.toml, em scripts/regras-do-piso.mjs).
// Os comentários e o set:html não são procurados nos documentos em Markdown, que
// citam os trechos ao explicar a regra; os dados de contato são.
// Mudar este script para uma meta passar vale como mudar o CONSTRAINTS.md.
//
// Uso: node scripts/buscas-do-piso.mjs
// Código 0: nada achado. Código 1: achou. Código 2: erro (fora de um repositório Git,
// ou nenhum arquivo lido).
import { existsSync, lstatSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { git } from './apoio.mjs';
import { contatoNaLinha, ehConfiguracaoAninhada, ehGerado } from './regras-do-piso.mjs';

// Imagens, fontes e vídeos não têm comentário, código nem texto para buscar.
const BINARIOS = /\.(png|jpe?g|webp|avif|gif|ico|woff2?|ttf|otf|mp4|webm|pdf)$/i;

// Montados por partes, para este arquivo não ser um achado de si mesmo.
const PROIBIDOS_EM_TODO_ARQUIVO = [
  { padrao: new RegExp(['istanbul', 'ignore'].join('\\s+')), motivo: 'tira linhas da cobertura' },
  { padrao: new RegExp(['v8', 'ignore'].join('\\s+')), motivo: 'tira linhas da cobertura' },
  { padrao: new RegExp(['c8', 'ignore'].join('\\s+')), motivo: 'tira linhas da cobertura' },
  {
    padrao: new RegExp(['gitleaks', 'allow'].join(':')),
    motivo: 'pede ao gitleaks para ignorar a linha',
  },
];
const SET_HTML = new RegExp(['set', 'html'].join(':'));
const IMPORTACAO = /^\s*import\s+(?:['"][^'"]+['"]|[\w${}\s,*]+\s+from\s+['"][^'"]+['"]);?\s*$/;
const SCRIPT_DO_ASTRO = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;

class Falha extends Error {}

function lista(saida) {
  return saida.split('\0').filter(Boolean);
}

function numeroDaLinha(texto, indice) {
  return texto.slice(0, indice).split('\n').length;
}

function scriptsDoAstro(arquivo, texto) {
  const achados = [];
  for (const bloco of texto.matchAll(SCRIPT_DO_ASTRO)) {
    const linha = numeroDaLinha(texto, bloco.index);
    if (bloco[1].trim())
      achados.push(
        `${arquivo}:${linha}: <script> com atributo; use <script> sem atributos, que o Astro processa`,
      );
    const codigo = bloco[2].split('\n').filter((l) => l.trim() && !IMPORTACAO.test(l));
    if (codigo.length)
      achados.push(
        `${arquivo}:${linha}: <script> com código além do import; a lógica mora num módulo .ts`,
      );
  }
  return achados;
}

function buscarNoTexto(arquivo, texto) {
  const achados = [];
  const documento = arquivo.endsWith('.md');
  texto.split('\n').forEach((conteudo, i) => {
    for (const regra of contatoNaLinha(arquivo, conteudo))
      achados.push(`${arquivo}:${i + 1}: ${regra}; tire o dado de contato do repositório`);
    if (documento) return;
    for (const { padrao, motivo } of PROIBIDOS_EM_TODO_ARQUIVO)
      if (padrao.test(conteudo)) achados.push(`${arquivo}:${i + 1}: comentário que ${motivo}`);
    if (arquivo.endsWith('.astro') && SET_HTML.test(conteudo))
      achados.push(
        `${arquivo}:${i + 1}: diretiva que interpreta texto como HTML; mostre o texto como texto`,
      );
  });
  if (arquivo.endsWith('.astro')) achados.push(...scriptsDoAstro(arquivo, texto));
  return achados;
}

function buscar() {
  try {
    git('rev-parse', '--is-inside-work-tree');
  } catch {
    throw new Falha('a pasta atual não é um repositório Git.');
  }
  const achados = [];
  // "<modo> <objeto> <estágio>\t<caminho>"; o modo 120000 é um link simbólico.
  const entradas = lista(git('ls-files', '--cached', '--stage', '-z')).map((entrada) => {
    const tab = entrada.indexOf('\t');
    return { modo: entrada.slice(0, 6), arquivo: entrada.slice(tab + 1) };
  });
  const rastreados = [...new Set(entradas.map((entrada) => entrada.arquivo))];
  const links = new Set(
    entradas.filter((entrada) => entrada.modo === '120000').map((entrada) => entrada.arquivo),
  );
  for (const arquivo of rastreados)
    if (ehGerado(arquivo))
      achados.push(
        `${arquivo}: rastreado pelo Git numa pasta gerada, que o gitleaks não varre; tire do Git`,
      );

  const novos = lista(git('ls-files', '--others', '--exclude-standard', '-z'));
  const todos = [...new Set([...rastreados, ...novos])];
  for (const arquivo of todos)
    if (lstatSync(arquivo, { throwIfNoEntry: false })?.isSymbolicLink()) links.add(arquivo);
  for (const arquivo of links)
    achados.push(`${arquivo}: link simbólico; guarde o arquivo de verdade no repositório`);
  for (const arquivo of todos)
    if (ehConfiguracaoAninhada(arquivo))
      achados.push(
        `${arquivo}: configuração fora da raiz, que muda ou desliga uma verificação; use a da raiz`,
      );

  const arquivos = todos.filter(
    (arquivo) => !links.has(arquivo) && existsSync(arquivo) && !BINARIOS.test(arquivo),
  );
  for (const arquivo of arquivos) {
    if (basename(arquivo) === '.gitleaksignore')
      achados.push(`${arquivo}: o piso não aceita entradas para o gitleaks ignorar`);
    achados.push(...buscarNoTexto(arquivo, readFileSync(arquivo, 'utf8')));
  }
  return { achados, lidos: arquivos.length };
}

try {
  const { achados, lidos } = buscar();
  if (lidos === 0) throw new Falha('nenhum arquivo lido; confira a pasta e o Git.');
  if (achados.length === 0) {
    console.log(`Buscas do piso: nada achado, ${lidos} arquivo(s) lido(s).`);
    process.exit(0);
  }
  console.error(
    `Buscas do piso: ${achados.length} achado(s) em ${lidos} arquivo(s) lido(s):\n${achados.map((a) => `  ${a}`).join('\n')}`,
  );
  process.exit(1);
} catch (erro) {
  const motivo = erro instanceof Falha ? erro.message : `erro inesperado: ${erro.message}`;
  console.error(`Buscas do piso: não deu para buscar, ${motivo}`);
  process.exit(2);
}
