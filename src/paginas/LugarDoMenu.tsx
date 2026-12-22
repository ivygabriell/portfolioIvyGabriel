// O lugar da ilha do menu: os links das seções que existem, já no HTML. O data-propriedades
// leva ao navegador o que a ilha precisa para se montar por cima dele (ilhas.tsx).
import { MENU, TEXTOS } from '../idiomas/textos';
import type { Idioma, Secao } from '../idiomas/tipos';
import { Menu, type PropriedadesDoMenu } from '../ilhas/Menu';

export function LugarDoMenu({ idioma, secoes }: { idioma: Idioma; secoes: readonly Secao[] }) {
  const textos = TEXTOS[idioma];
  const menu: PropriedadesDoMenu = {
    rotulo: textos.menu.rotulo,
    abrir: MENU,
    fechar: textos.menu.fechar,
    itens: secoes.map((secao) => ({ ancora: `#${secao}`, texto: textos.secoes[secao] })),
  };
  return (
    <div data-ilha="menu" data-propriedades={JSON.stringify(menu)}>
      <Menu rotulo={menu.rotulo} abrir={menu.abrir} fechar={menu.fechar} itens={menu.itens} />
    </div>
  );
}
