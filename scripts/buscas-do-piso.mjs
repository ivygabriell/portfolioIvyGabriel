#!/usr/bin/env node
// Buscas que completam o ESLint e o gitleaks (CONSTRAINTS.md), nos arquivos do Git e
// nos novos ainda fora dele, menos os documentos em Markdown, que citam os trechos
// ao explicar a regra:
//   - set:html num .astro ("Texto como texto");
//   - comentário que tira linhas da cobertura, do istanbul, do v8 ou do c8 (piso);
//   - comentário que pede ao gitleaks para ignorar a linha (piso);
//   - um .gitleaksignore (piso: nenhuma entrada nova);
//   - <script> de .astro com atributo ou com algo além de import ("Cobertura");
//   - arquivo rastreado pelo Git numa pasta gerada, que o .gitleaks.toml deixa de
//     fora também no histórico ("Segredos");
//   - telefone, link do WhatsApp com número ou e-mail fora da lista num .svg, que a
//     configuração padrão do gitleaks não varre ("Segredos"; as expressões espelham
//     as regras do .gitleaks.toml).
// Mudar este script para uma meta passar vale como mudar o CONSTRAINTS.md.
//
// Uso: node scripts/buscas-do-piso.mjs
// Código 0: nada achado. Código 1: achou. Código 2: erro (fora de um repositório Git,
// ou nenhum arquivo lido).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';

// Imagens, fontes e vídeos não têm comentário nem código para buscar.
const BINARIOS = /\.(png|jpe?g|webp|avif|gif|ico|woff2?|ttf|otf|mp4|webm|pdf)$/i;

// As pastas que o [[allowlists]] do .gitleaks.toml deixa de fora.
const PASTAS_GERADAS = [
  'node_modules/',
  'dist/',
  '.astro/',
  'coverage/',
  'test-results/',
  'playwright-report/',
  '.lighthouseci/',
  '.ferramentas/',
];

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

// As mesmas expressões das regras do .gitleaks.toml, para os .svg.
const CONTATO_EM_SVG = [
  {
    regra: 'telefone-br',
    padrao:
      /(?:(?:^|[^0-9A-Za-z])(?:(?:\+?55[\s.-]?)?(?:\(\s*[1-9][0-9]\s*\)|[1-9][0-9])[\s.-]?(?:9[\s.]?)?[0-9]{4}[\s.-][0-9]{4}|(?:\+?55[\s.-]?)?(?:\(\s*[1-9][0-9]\s*\)\s?|[1-9][0-9][\s.-])9[0-9]{8}|9[0-9]{4}-[0-9]{4})|(?:^|[^0-9A-Za-z.,])(?:55)?[1-9][0-9]9[0-9]{8})(?:[^0-9A-Za-z]|$)/,
  },
  { regra: 'telefone-e164', padrao: /\+[1-9][0-9]{7,14}(?:[^0-9]|$)/ },
  {
    regra: 'whatsapp-com-numero',
    padrao: /(?:wa\.me\/|whatsapp\.com\/send\/?\?phone=)\+?[0-9]{6,}/,
  },
];
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
const EMAIL_PERMITIDO = [
  /@(?:[A-Za-z0-9-]+\.)*test$/,
  /@example\.com$/,
  /@[0-9]+(?:\.[0-9]+)?x\.(?:png|jpe?g|webp|avif|gif|svg)$/,
];

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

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

function contatoNoSvg(arquivo, conteudo, numero) {
  const achados = [];
  for (const { regra, padrao } of CONTATO_EM_SVG)
    if (padrao.test(conteudo)) achados.push(`${arquivo}:${numero}: ${regra} num .svg`);
  for (const [email] of conteudo.matchAll(EMAIL))
    if (!EMAIL_PERMITIDO.some((p) => p.test(email)))
      achados.push(`${arquivo}:${numero}: email-fora-da-lista num .svg`);
  return achados;
}

function buscar() {
  const achados = [];
  const rastreados = lista(git('ls-files', '--cached', '-z'));
  for (const arquivo of rastreados)
    if (PASTAS_GERADAS.some((pasta) => arquivo.startsWith(pasta)))
      achados.push(
        `${arquivo}: rastreado pelo Git numa pasta gerada, que o gitleaks não varre; tire do Git`,
      );

  const novos = lista(git('ls-files', '--others', '--exclude-standard', '-z'));
  const arquivos = [...new Set([...rastreados, ...novos])].filter(
    (arquivo) => existsSync(arquivo) && !arquivo.endsWith('.md') && !BINARIOS.test(arquivo),
  );
  for (const arquivo of arquivos) {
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
      if (arquivo.toLowerCase().endsWith('.svg'))
        achados.push(...contatoNoSvg(arquivo, conteudo, i + 1));
    });
    if (arquivo.endsWith('.astro')) achados.push(...scriptsDoAstro(arquivo, texto));
  }
  return { achados, lidos: arquivos.length };
}

try {
  const { achados, lidos } = buscar();
  if (lidos === 0) {
    console.error('Buscas do piso: nenhum arquivo lido; confira a pasta e o Git.');
    process.exit(2);
  }
  if (achados.length === 0) {
    console.log(`Buscas do piso: nada achado, ${lidos} arquivo(s) lido(s).`);
    process.exit(0);
  }
  console.error(
    `Buscas do piso: ${achados.length} achado(s) em ${lidos} arquivo(s) lido(s):\n${achados.map((a) => `  ${a}`).join('\n')}`,
  );
  process.exit(1);
} catch (erro) {
  console.error(`Buscas do piso: não deu para buscar, ${erro.message}`);
  process.exit(2);
}
