// Prova da linha "Segredos" do CONSTRAINTS.md: o gitleaks, com o .gitleaks.toml do
// projeto, acha telefone, link do WhatsApp com número, e-mail fora da lista
// permitida e token, e só aceita em tests/fixtures/ os valores reservados.
// Os valores vêm de tests/fixtures/contato.ts. O controle positivo é a regra
// esperada na saída. Apagar ou enfraquecer este teste é mudança de regra
// (CONSTRAINTS.md, piso).
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CAMINHOS_COM_NUMERO,
  DECIMAL_COM_OS_DIGITOS,
  EMAIL_EXEMPLO,
  EMAIL_FORA_DA_LISTA,
  EMAIL_RESERVADO,
  LINK_WHATSAPP,
  LIMITE_FIXO_IGUAL_A_PERIODO,
  NUMERO_RESERVADO,
  OUTRAS_DATAS,
  PERIODOS,
  TELEFONE_E164,
  TELEFONE_FORMATADO,
  TELEFONE_SO_DIGITOS,
  TELEFONES_COM_HIFEN_DEPOIS_DO_9,
  TELEFONES_COM_TRACO_TIPOGRAFICO,
  TELEFONES_DA_REVISAO,
  TELEFONES_DEPOIS_DE_BARRA,
  TELEFONES_DEPOIS_DE_VIRGULA,
  TELEFONES_EM_FORMATOS_COMUNS,
  TELEFONES_EM_OUTROS_FORMATOS,
  TELEFONES_PARECIDOS_COM_PERIODO,
  TOKEN_GITHUB_FALSO,
  CAMINHO_COM_CELULAR_DE_DDD_QUE_EXISTE,
} from '../fixtures/contato';

const SCRIPT = resolve('scripts/segredos.mjs');
const PERMITIR = ['gitleaks', 'allow'].join(':');
const pastas: string[] = [];

function pasta(arquivos: Record<string, string>): string {
  const raiz = mkdtempSync(join(tmpdir(), 'segredos-'));
  pastas.push(raiz);
  for (const [arquivo, conteudo] of Object.entries(arquivos)) {
    mkdirSync(join(raiz, arquivo, '..'), { recursive: true });
    writeFileSync(join(raiz, arquivo), conteudo);
  }
  return raiz;
}

function varrer(
  alvo: string,
  extras: string[] = [],
  env: NodeJS.ProcessEnv = process.env,
): { codigo: number | null; saida: string } {
  const r = spawnSync(process.execPath, [SCRIPT, 'dir', '--alvo', alvo, ...extras], {
    encoding: 'utf8',
    env,
  });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

// Um gitleaks falso: sai com o código pedido e, se houver, escreve o relatório e
// uma mensagem no stderr.
function binarioFalso(codigo: number, relatorio?: string, erro?: string): string {
  const raiz = pasta({});
  const caminho = join(raiz, 'gitleaks-falso');
  const escrita =
    relatorio === undefined
      ? ''
      : `const i = process.argv.indexOf('--report-path');\nrequire('node:fs').writeFileSync(process.argv[i + 1], ${JSON.stringify(relatorio)});\n`;
  const stderr = erro === undefined ? '' : `process.stderr.write(${JSON.stringify(erro)});\n`;
  writeFileSync(caminho, `#!${process.execPath}\n${escrita}${stderr}process.exit(${codigo});\n`);
  chmodSync(caminho, 0o755);
  return caminho;
}

const MODO_DE_TESTE = { ...process.env, SEGREDOS_ACEITAR_BINARIO_DE_TESTE: '1' };

afterEach(() => {
  for (const raiz of pastas.splice(0)) rmSync(raiz, { recursive: true, force: true });
});

describe('segredos: o que viola', () => {
  it('acha um celular brasileiro formatado', () => {
    const r = varrer(pasta({ 'src/contato.ts': `export const fone = '${TELEFONE_FORMATADO}';\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-br');
    expect(r.saida).not.toContain(TELEFONE_FORMATADO);
  });

  it('acha um celular brasileiro só com dígitos', () => {
    const r = varrer(
      pasta({ 'src/contato.ts': `export const fone = '${TELEFONE_SO_DIGITOS}';\n` }),
    );
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-br');
  });

  it.each(TELEFONES_EM_FORMATOS_COMUNS)('acha o celular no formato comum %s', (telefone) => {
    const r = varrer(pasta({ 'src/contato.ts': `export const fone = '${telefone}';\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-br');
  });

  it.each(TELEFONES_EM_OUTROS_FORMATOS)('acha o telefone no formato %s', (telefone) => {
    const r = varrer(pasta({ 'src/contato.ts': `export const fone = '${telefone}';\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-br');
  });

  it.each([
    ...TELEFONES_COM_TRACO_TIPOGRAFICO,
    ...TELEFONES_COM_HIFEN_DEPOIS_DO_9,
    ...TELEFONES_PARECIDOS_COM_PERIODO,
    ...TELEFONES_DEPOIS_DE_BARRA,
    ...TELEFONES_DA_REVISAO,
    CAMINHO_COM_CELULAR_DE_DDD_QUE_EXISTE,
  ])('acha o telefone em %s', (texto) => {
    const r = varrer(pasta({ 'src/contato.ts': `export const texto = '${texto}';\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-br');
    expect(r.saida).not.toContain(texto);
  });

  it('acha um telefone na mesma linha do número de um certificado', () => {
    const linha = `${CAMINHOS_COM_NUMERO[0]} e ${TELEFONE_SO_DIGITOS}`;
    const r = varrer(pasta({ 'src/contato.ts': `export const texto = '${linha}';\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-br');
  });

  // A vírgula é separador (CSV, listas); um decimal com vírgula e os mesmos dígitos
  // também acusa, por decisão da Lead: vazar é pior que um falso positivo.
  it.each(TELEFONES_DEPOIS_DE_VIRGULA)('acha o telefone depois da vírgula em %s', (texto) => {
    const r = varrer(pasta({ 'src/dados.csv': `${texto}\n` }));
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
    const r = varrer(
      pasta({ 'src/contato.ts': `export const email = '${EMAIL_FORA_DA_LISTA}';\n` }),
    );
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('email-fora-da-lista');
  });

  it('acha um token pelas regras padrão do gitleaks', () => {
    const r = varrer(pasta({ 'src/config.ts': `export const chave = '${TOKEN_GITHUB_FALSO}';\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('github-pat');
  });

  it('não aceita o comentário que pede para ignorar a linha', () => {
    const r = varrer(
      pasta({ 'src/config.ts': `export const chave = '${TOKEN_GITHUB_FALSO}'; // ${PERMITIR}\n` }),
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

  it('aceita um decimal com ponto e os mesmos dígitos de um celular', () => {
    const r = varrer(
      pasta({ 'src/conta.ts': `export const valor = ${DECIMAL_COM_OS_DIGITOS};\n` }),
    );
    expect(r.codigo, r.saida).toBe(0);
  });

  it.each([...PERIODOS, ...OUTRAS_DATAS, ...CAMINHOS_COM_NUMERO])(
    'aceita %s, que não é telefone',
    (texto) => {
      const r = varrer(pasta({ 'conteudo/item.ts': `export const texto = '${texto}';\n` }));
      expect(r.codigo, r.saida).toBe(0);
    },
  );

  it('limite conhecido: aceita um fixo com DDD 11 igual a um período de mês e anos', () => {
    const r = varrer(
      pasta({ 'conteudo/item.ts': `export const texto = '${LIMITE_FIXO_IGUAL_A_PERIODO}';\n` }),
    );
    expect(r.codigo, r.saida).toBe(0);
  });

  it('aceita o nome de uma imagem em alta densidade, como logo@2x.png', () => {
    const r = varrer(pasta({ 'src/imagem.ts': "export const imagem = 'logo@2x.png';\n" }));
    expect(r.codigo, r.saida).toBe(0);
  });

  it('não varre as pastas geradas pelo build e pelas dependências', () => {
    const r = varrer(
      pasta({
        'dist/index.html': `<p>${TELEFONE_FORMATADO}</p>\n`,
        'node_modules/pacote/index.js': `module.exports = '${EMAIL_FORA_DA_LISTA}';\n`,
        'coverage/lcov.info': `SF:${TELEFONE_E164}\n`,
      }),
    );
    expect(r.codigo, r.saida).toBe(0);
  });
});

describe('segredos: erros que falham', () => {
  it('falha quando o alvo não existe', () => {
    const r = varrer(join(tmpdir(), 'segredos-alvo-que-nao-existe'));
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('não existe');
  });

  it('falha quando a pasta varrida tem um .gitleaksignore', () => {
    const r = varrer(pasta({ '.gitleaksignore': 'abc:src/a.ts:regra:1\n', 'src/a.ts': '1\n' }));
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('.gitleaksignore');
  });

  it('recusa um binário com a soma SHA-256 diferente da fixada', () => {
    const falso = binarioFalso(0, '[]');
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso]);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('SHA-256');
  });

  it('falha quando o gitleaks sai com erro (código 1)', () => {
    const falso = binarioFalso(1);
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso], MODO_DE_TESTE);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('o gitleaks falhou (código 1)');
  });

  it('falha quando o gitleaks sai com 1 e escreve um relatório vazio', () => {
    const falso = binarioFalso(1, '[]');
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso], MODO_DE_TESTE);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('o gitleaks falhou (código 1)');
  });

  it('falha quando o gitleaks sai com 0 mas escreve um erro', () => {
    const falso = binarioFalso(0, '[]', 'fatal: erro do git');
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso], MODO_DE_TESTE);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('o gitleaks escreveu erros: fatal: erro do git');
  });

  it('falha quando o relatório traz o valor em vez de REDACTED', () => {
    const falso = binarioFalso(10, '[{"RuleID":"x","File":"a","StartLine":1,"Secret":"valor"}]');
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso], MODO_DE_TESTE);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('o --redact não foi aplicado');
    expect(r.saida).not.toContain('valor"');
  });

  it('falha quando o gitleaks diz que achou e não escreve o relatório', () => {
    const falso = binarioFalso(10);
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso], MODO_DE_TESTE);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('saiu com 10 sem escrever o relatório');
  });

  it('falha quando o gitleaks diz que achou e o relatório vem vazio', () => {
    const falso = binarioFalso(10, '[]');
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso], MODO_DE_TESTE);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('o relatório veio vazio');
  });

  it('falha quando o gitleaks passa sem escrever o relatório', () => {
    const falso = binarioFalso(0);
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso], MODO_DE_TESTE);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('saiu com 0 sem escrever o relatório');
  });

  it('falha quando o gitleaks passa e o relatório traz achados', () => {
    const falso = binarioFalso(0, '[{"RuleID":"x","File":"a","StartLine":1,"Secret":"REDACTED"}]');
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso], MODO_DE_TESTE);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('saiu com 0, mas o relatório traz achados');
  });

  it('falha quando o relatório não é uma lista', () => {
    const falso = binarioFalso(10, '{"RuleID":"x"}');
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso], MODO_DE_TESTE);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('não é uma lista');
  });

  it('controle: o binário falso que acha e escreve o relatório dá código 1', () => {
    const falso = binarioFalso(
      10,
      '[{"RuleID":"regra-falsa","File":"a","StartLine":1,"Secret":"REDACTED"}]',
    );
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso], MODO_DE_TESTE);
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('regra-falsa');
  });

  it('fora dos testes, ignora o pedido de aceitar um binário sem a soma fixada', () => {
    const falso = binarioFalso(0, '[]');
    const semVitest = { ...MODO_DE_TESTE, VITEST: '' };
    const r = varrer(pasta({ 'src/a.ts': '1\n' }), ['--binario', falso], semVitest);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('SHA-256');
  });
});
