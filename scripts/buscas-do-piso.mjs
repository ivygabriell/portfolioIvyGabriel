#!/usr/bin/env node
// Buscas que completam o ESLint (CONSTRAINTS.md), nos arquivos do Git e nos novos
// ainda fora dele, menos os documentos em Markdown, que citam os trechos ao
// explicar a regra:
//   - set:html num .astro ("Texto como texto");
//   - comentário que tira linhas da cobertura, do istanbul, do v8 ou do c8 (piso);
//   - comentário que pede ao gitleaks para ignorar a linha (piso);
//   - um .gitleaksignore (piso: nenhuma entrada nova);
//   - <script> de .astro com atributo ou com algo além de import ("Cobertura").
// Mudar este script para uma meta passar vale como mudar o CONSTRAINTS.md.
//
// Uso: node scripts/buscas-do-piso.mjs
// Código 0: nada achado. Código 1: achou. Código 2: erro (por exemplo, fora de um repositório Git).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';

// Imagens, fontes e vídeos não têm comentário nem código para buscar.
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

function arquivosDoProjeto() {
  const saida = execFileSync(
    'git',
    ['ls-files', '--cached', '--others', '--exclude-standard', '-z'],
    {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  return saida
    .split('\0')
    .filter(
      (arquivo) =>
        arquivo && existsSync(arquivo) && !arquivo.endsWith('.md') && !BINARIOS.test(arquivo),
    );
}

function numeroDaLinha(texto, indice) {
  return texto.slice(0, indice).split('\n').length;
}

function scriptsDoAstro(arquivo, texto) {
  const achados = [];
  for (const bloco of texto.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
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

function buscar() {
  const achados = [];
  for (const arquivo of arquivosDoProjeto()) {
    if (basename(arquivo) === '.gitleaksignore')
      achados.push(`${arquivo}: o piso não aceita entradas para o gitleaks ignorar`);
    const texto = readFileSync(arquivo, 'utf8');
    texto.split('\n').forEach((conteudo, i) => {
      for (const { padrao, motivo } of PROIBIDOS_EM_TODO_ARQUIVO)
        if (padrao.test(conteudo)) achados.push(`${arquivo}:${i + 1}: comentário que ${motivo}`);
      if (arquivo.endsWith('.astro') && SET_HTML.test(conteudo))
        achados.push(
          `${arquivo}:${i + 1}: diretiva que interpreta texto como HTML; mostre o texto como texto`,
        );
    });
    if (arquivo.endsWith('.astro')) achados.push(...scriptsDoAstro(arquivo, texto));
  }
  return achados;
}

try {
  const achados = buscar();
  if (achados.length === 0) {
    console.log('Buscas do piso: nada achado.');
    process.exit(0);
  }
  console.error(
    `Buscas do piso: ${achados.length} achado(s):\n${achados.map((a) => `  ${a}`).join('\n')}`,
  );
  process.exit(1);
} catch (erro) {
  console.error(`Buscas do piso: não deu para buscar, ${erro.message}`);
  process.exit(2);
}
