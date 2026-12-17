import { text } from 'node:stream/consumers';
import { prerenderToNodeStream } from 'react-dom/static';
import { expect, it } from 'vitest';
import { lerHtml } from '../../scripts/ler-html.mjs';
import { DadosEstruturados } from './DadosEstruturados';

const HOSTIL = '</script><script>alert(1)</script><!--';

it('escapa todo < do conteúdo, e o JSON continua com o texto original', async () => {
  const { prelude } = await prerenderToNodeStream(<DadosEstruturados dados={{ name: HOSTIL }} />);
  const scripts = lerHtml(await text(prelude)).querySelectorAll('script');

  expect(scripts).toHaveLength(1);
  expect(scripts[0]?.textContent).not.toContain('<');
  expect(JSON.parse(scripts[0]?.textContent ?? '')).toEqual({ name: HOSTIL });
});
