// Prova da linha "Segredos" do CONSTRAINTS.md: o gitleaks, com o .gitleaks.toml do
// projeto, acha telefone, link do WhatsApp com número, e-mail fora da lista
// permitida e token, e só aceita em tests/fixtures/ os valores reservados.
// Os valores são montados em tempo de execução, para este arquivo não ser um achado.
// O controle positivo é a regra esperada na saída. Apagar ou enfraquecer este
// teste é mudança de regra (CONSTRAINTS.md, piso).
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = resolve('scripts/segredos.mjs');
const pastas: string[] = [];

const celular = ['11', '98765', '4321'];
const TELEFONE_FORMATADO = `(${celular[0]}) ${celular[1]}-${celular[2]}`;
const TELEFONE_SO_DIGITOS = celular.join('');
const TELEFONE_E164 = ['+55', ...celular].join('');
const LINK_WHATSAPP = `https://wa.me/${['55', ...celular].join('')}`;
const EMAIL_PESSOAL = ['fulana', 'provedor.com'].join('@');
const EMAIL_RESERVADO = ['cliente', 'exemplo.test'].join('@');
const EMAIL_EXEMPLO = ['cliente', 'example.com'].join('@');
const NUMERO_RESERVADO = ['55', '00', '900000001'].join('');
const TOKEN_GITHUB = ['ghp', 'aB3dE5fG7hJ9kL2mN4pQ6rS8tU0vW1xY3zC5'].join('_');
const PERMITIR = ['gitleaks', 'allow'].join(':');

function pasta(arquivos: Record<string, string>): string {
  const raiz = mkdtempSync(join(tmpdir(), 'segredos-'));
  pastas.push(raiz);
  for (const [arquivo, conteudo] of Object.entries(arquivos)) {
    mkdirSync(join(raiz, arquivo, '..'), { recursive: true });
    writeFileSync(join(raiz, arquivo), conteudo);
  }
  return raiz;
}

function varrer(alvo: string): { codigo: number | null; saida: string } {
  const r = spawnSync(process.execPath, [SCRIPT, 'dir', '--alvo', alvo], { encoding: 'utf8' });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

afterEach(() => {
  for (const raiz of pastas.splice(0)) rmSync(raiz, { recursive: true, force: true });
});

describe('segredos: o que viola', () => {
  it('acha um celular brasileiro formatado', () => {
    const r = varrer(pasta({ 'src/contato.ts': `export const fone = '${TELEFONE_FORMATADO}';\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-br');
  });

  it('acha um celular brasileiro só com dígitos', () => {
    const r = varrer(
      pasta({ 'src/contato.ts': `export const fone = '${TELEFONE_SO_DIGITOS}';\n` }),
    );
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-br');
  });

  it('acha um telefone no formato E.164', () => {
    const r = varrer(pasta({ 'src/contato.ts': `export const fone = '${TELEFONE_E164}';\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-e164');
  });

  it('acha um link do WhatsApp com número', () => {
    const r = varrer(pasta({ 'src/contato.ts': `export const link = '${LINK_WHATSAPP}';\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('whatsapp-com-numero');
  });

  it('acha um e-mail fora da lista permitida', () => {
    const r = varrer(pasta({ 'src/contato.ts': `export const email = '${EMAIL_PESSOAL}';\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('email-fora-da-lista');
  });

  it('acha um token pelas regras padrão do gitleaks', () => {
    const r = varrer(pasta({ 'src/config.ts': `export const chave = '${TOKEN_GITHUB}';\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('github-pat');
  });

  it('não aceita o comentário que pede para ignorar a linha', () => {
    const r = varrer(
      pasta({ 'src/config.ts': `export const chave = '${TOKEN_GITHUB}'; // ${PERMITIR}\n` }),
    );
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('github-pat');
  });

  it('acha o número reservado das fixtures fora de tests/fixtures/', () => {
    const r = varrer(pasta({ 'src/contato.ts': `export const fone = '+${NUMERO_RESERVADO}';\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-e164');
  });

  it('acha em tests/fixtures/ um número fora do prefixo reservado', () => {
    const r = varrer(
      pasta({ 'tests/fixtures/contato.ts': `export const fone = '${TELEFONE_E164}';\n` }),
    );
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-e164');
  });

  it('acha em tests/fixtures/ um link do WhatsApp fora do prefixo reservado', () => {
    const r = varrer(
      pasta({ 'tests/fixtures/contato.ts': `export const link = '${LINK_WHATSAPP}';\n` }),
    );
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('whatsapp-com-numero');
  });
});

describe('segredos: o que passa', () => {
  it('aceita código sem dados de contato', () => {
    const r = varrer(
      pasta({ 'src/soma.ts': 'export const soma = (a: number, b: number) => a + b;\n' }),
    );
    expect(r.codigo, r.saida).toBe(0);
  });

  it('aceita em tests/fixtures/ o número e o link com o prefixo reservado', () => {
    const conteudo = `export const fone = '+${NUMERO_RESERVADO}';\nexport const link = 'https://wa.me/${NUMERO_RESERVADO}';\n`;
    const r = varrer(pasta({ 'tests/fixtures/contato.ts': conteudo }));
    expect(r.codigo, r.saida).toBe(0);
  });

  it('aceita e-mail no domínio reservado .test', () => {
    const r = varrer(pasta({ 'src/contato.ts': `export const email = '${EMAIL_RESERVADO}';\n` }));
    expect(r.codigo, r.saida).toBe(0);
  });

  it('aceita e-mail em example.com', () => {
    const r = varrer(pasta({ 'src/contato.ts': `export const email = '${EMAIL_EXEMPLO}';\n` }));
    expect(r.codigo, r.saida).toBe(0);
  });

  it('não varre as pastas geradas pelo build e pelas dependências', () => {
    const r = varrer(
      pasta({
        'dist/index.html': `<p>${TELEFONE_FORMATADO}</p>\n`,
        'node_modules/pacote/index.js': `module.exports = '${EMAIL_PESSOAL}';\n`,
        'coverage/lcov.info': `SF:${TELEFONE_E164}\n`,
      }),
    );
    expect(r.codigo, r.saida).toBe(0);
  });
});

describe('segredos: erro da ferramenta', () => {
  it('falha quando o alvo não existe', () => {
    const r = varrer(join(tmpdir(), 'segredos-alvo-que-nao-existe'));
    expect(r.codigo, r.saida).toBe(2);
  });
});
