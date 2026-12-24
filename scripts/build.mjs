#!/usr/bin/env node
// O npm run build: confere as variáveis, gera os arquivos do navegador, gera o HTML com o
// React e escreve o mapa do site, o robots.txt e os cabeçalhos, tudo em dist/. O caminho é o de
// pré-renderização do guia do Vite: https://vite.dev/guide/ssr#pre-rendering-ssg
//
// Uso: AMBIENTE=previa npm run build
// As variáveis estão em scripts/ambiente.mjs.
// Código 0: o dist/ está completo. Código 1: alguma parte falhou.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import { lerAmbiente } from './ambiente.mjs';
import { mensagem } from './apoio.mjs';
import { gerarCabecalhos } from './cabecalhos.mjs';
import {
  enderecosDosCurriculos,
  gravarCurriculos,
  lerCurriculos,
  PASTA_DO_REPOSITORIO,
  pastaDoCurriculo,
  recusarPdfsForaDoCurriculo,
} from './curriculo.mjs';
import { lerImagensDaPrevia } from './png-da-previa.mjs';

const SAIDA = 'dist';
const SAIDA_DO_GERADOR = 'dist-ssr';

/** Gera o script das ilhas, o do idioma, o CSS e a cópia de public/, e devolve os nomes com hash. */
async function gerarArquivosDoNavegador() {
  const resultado = await build({ build: { outDir: SAIDA } });
  const arquivos = 'output' in resultado ? resultado.output.map((item) => item.fileName) : [];

  /** @param {RegExp} padrao */
  const endereco = (padrao) => {
    const arquivo = arquivos.find((nome) => padrao.test(nome));
    if (!arquivo) throw new Error(`o Vite não gerou um arquivo ${padrao}.`);
    return `/${arquivo}`;
  };
  return {
    ilhas: endereco(/^assets\/ilhas-.+\.js$/),
    idioma: endereco(/^assets\/idioma-.+\.js$/),
    estilos: endereco(/^assets\/estilos-.+\.css$/),
  };
}

/** @returns {Promise<typeof import('../src/gerar')>} */
async function carregarGerador() {
  await build({
    build: { ssr: 'src/gerar.tsx', outDir: SAIDA_DO_GERADOR, copyPublicDir: false },
  });
  return import(pathToFileURL(join(process.cwd(), SAIDA_DO_GERADOR, 'gerar.js')).href);
}

try {
  // Antes de tudo: um build que falha não deixa o dist/ do anterior parecendo o novo.
  rmSync(SAIDA, { recursive: true, force: true });
  const site = lerAmbiente(process.env);
  // O React publicado é sempre o de produção, mesmo que quem chama use outro NODE_ENV.
  process.env.NODE_ENV = 'production';

  const { gerarPaginas, mapaDoSite, pastaDoConteudo, robotsDoSite } = await carregarGerador();
  const conteudo = pastaDoConteudo(process.cwd(), process.env.CONTEUDO);
  if (!conteudo.ok) throw new Error(conteudo.erros.join('\n'));
  // Antes do Vite, que copia public/ inteiro: um arquivo errado ali não chega ao dist/.
  lerCurriculos(process.cwd(), PASTA_DO_REPOSITORIO);
  recusarPdfsForaDoCurriculo(process.cwd());
  const imagens = lerImagensDaPrevia(process.cwd());
  const pdfs = lerCurriculos(process.cwd(), pastaDoCurriculo(conteudo.valor));
  const arquivos = await gerarArquivosDoNavegador();
  const curriculos = enderecosDosCurriculos(pdfs);
  const paginas = await gerarPaginas(site, { ...arquivos, curriculos, imagens });
  // Só depois das páginas: a trava da produção para o build antes de um PDF das fixtures entrar.
  gravarCurriculos(process.cwd(), pdfs);
  for (const [arquivo, html] of paginas) {
    const destino = join(SAIDA, arquivo);
    mkdirSync(dirname(destino), { recursive: true });
    writeFileSync(destino, html);
  }
  writeFileSync(join(SAIDA, 'sitemap.xml'), mapaDoSite(site.siteUrl));
  writeFileSync(join(SAIDA, 'robots.txt'), robotsDoSite(site.siteUrl));
  writeFileSync(join(SAIDA, '_headers'), gerarCabecalhos(site.ambiente));
  console.log(`Build: ${SAIDA}/ pronto, com AMBIENTE=${site.ambiente}.`);
} catch (erro) {
  console.error(`Build: ${mensagem(erro)}`);
  process.exitCode = 1;
  // O que já saiu também se apaga: um dist/ pela metade teria o que o Vite copiou de public/.
  rmSync(SAIDA, { recursive: true, force: true });
}
