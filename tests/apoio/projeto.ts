// Uma cópia do projeto numa pasta temporária, com o node_modules dele, para rodar os
// comandos do package.json sem mexer no dist/ de quem roda os testes.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const DO_PROJETO = [
  'package.json',
  '.npmrc',
  'vite.config.ts',
  'tsconfig.json',
  'wrangler.jsonc',
  'CONSTRAINTS.md',
  'src',
  'public',
  'scripts',
];

// As variáveis do build que quem roda os testes tenha no ambiente não entram nos casos.
const SEM_VARIAVEIS = { AMBIENTE: '', SITE_URL: '', CF_ANALYTICS_TOKEN: '' };

export const PREVIA = { AMBIENTE: 'previa' };
export const PRODUCAO = {
  AMBIENTE: 'producao',
  SITE_URL: 'https://portfolio.test',
  CF_ANALYTICS_TOKEN: 'token-falso',
};

export interface Projeto {
  raiz: string;
  escrever: (arquivo: string, conteudo: string) => void;
  npmRun: (
    script: string,
    variaveis?: Record<string, string>,
  ) => { codigo: number | null; saida: string };
  remover: () => void;
}

export function copiarProjeto(): Projeto {
  const raiz = realpathSync(mkdtempSync(join(tmpdir(), 'projeto-')));
  for (const item of DO_PROJETO) cpSync(resolve(item), join(raiz, item), { recursive: true });
  symlinkSync(resolve('node_modules'), join(raiz, 'node_modules'));
  return {
    raiz,
    escrever: (arquivo, conteudo) => writeFileSync(join(raiz, arquivo), conteudo),
    npmRun: (script, variaveis = {}) => {
      const r = spawnSync('npm', ['run', '-s', script], {
        cwd: raiz,
        encoding: 'utf8',
        env: { ...process.env, ...SEM_VARIAVEIS, ...variaveis },
      });
      return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
    },
    remover: () => rmSync(raiz, { recursive: true, force: true }),
  };
}
