// O arquivo do retrato (R-01), numa pasta temporária: nada aqui é gravado em public/midia/.
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { lerRetrato } from './retrato';

/** O começo de todo WebP, com o que faltar até o tamanho pedido. */
const webp = (tamanho = 64) =>
  Buffer.concat([Buffer.from('RIFF\0\0\0\0WEBP', 'latin1'), Buffer.alloc(tamanho - 12)]);

let raiz: string;
const gravar = (nome: string, bytes: Buffer) => {
  mkdirSync(join(raiz, 'public/midia'), { recursive: true });
  writeFileSync(join(raiz, 'public/midia', nome), bytes);
};

beforeEach(() => {
  raiz = mkdtempSync(join(tmpdir(), 'retrato-'));
});
afterEach(() => rmSync(raiz, { recursive: true, force: true }));

describe('o arquivo do retrato', () => {
  it('com o arquivo, devolve o endereço dele no site', () => {
    gravar('retrato.webp', webp());

    expect(lerRetrato(raiz)).toBe('/midia/retrato.webp');
  });

  it('sem a pasta, não há retrato', () => {
    expect(lerRetrato(raiz)).toBeUndefined();
  });

  it('só com as imagens de prévia na pasta, também não', () => {
    gravar('previa-pt.png', Buffer.from('png'));

    expect(lerRetrato(raiz)).toBeUndefined();
  });

  it.each([
    ['um JPEG com o nome trocado', Buffer.from([0xff, 0xd8, 0xff, 0xe0])],
    ['um arquivo vazio', Buffer.alloc(0)],
    ['outro formato do mesmo recipiente', Buffer.from('RIFF\0\0\0\0WAVE', 'latin1')],
    ['WEBP sem o RIFF antes', Buffer.from('XXXX\0\0\0\0WEBP', 'latin1')],
  ])('%s falha, dizendo o que fazer', (_caso, bytes) => {
    gravar('retrato.webp', bytes);

    expect(() => lerRetrato(raiz)).toThrow(
      'public/midia/retrato.webp: não é uma imagem WebP. Exporte a foto de novo em WebP; trocar só a extensão não basta.',
    );
  });

  // Sem isto, a foto ficaria de fora sem nenhum aviso; no Mac, a de outra caixa abriria.
  it.each([
    'retrato.jpg',
    'Retrato.webp',
    'retrato.WEBP',
    'retrato (1).webp',
    'retrato-final.webp',
    'retrato',
  ])('o nome %s falha', (nome) => {
    gravar(nome, webp());

    expect(() => lerRetrato(raiz)).toThrow(
      `public/midia/${nome}: o retrato é um arquivo só, retrato.webp, em minúsculas. Exporte a foto em WebP com esse nome e apague este.`,
    );
  });

  it('uma pasta com o nome do retrato falha', () => {
    mkdirSync(join(raiz, 'public/midia/retrato.webp'), { recursive: true });

    expect(() => lerRetrato(raiz)).toThrow('public/midia/retrato.webp: não é um arquivo comum');
  });

  it('um link simbólico no lugar da foto falha', () => {
    writeFileSync(join(raiz, 'fora.webp'), webp());
    mkdirSync(join(raiz, 'public/midia'), { recursive: true });
    symlinkSync(join(raiz, 'fora.webp'), join(raiz, 'public/midia/retrato.webp'));

    expect(() => lerRetrato(raiz)).toThrow('public/midia/retrato.webp: não é um arquivo comum');
  });

  it('com 100 KB passa, e com um byte a mais falha: a foto atrasaria a abertura', () => {
    gravar('retrato.webp', webp(100 * 1024));
    expect(lerRetrato(raiz)).toBe('/midia/retrato.webp');

    gravar('retrato.webp', webp(100 * 1024 + 1));
    expect(() => lerRetrato(raiz)).toThrow('public/midia/retrato.webp: passa de 100 KB');
  });
});
