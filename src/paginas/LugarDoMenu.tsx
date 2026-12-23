// O lugar da ilha do menu: os links das seções que existem, já no HTML. O data-propriedades
// leva ao navegador o que a ilha precisa para se montar por cima dele (ilhas.tsx).
import type { Curriculo } from '../conteudo/curriculo';
import { MENU, TEXTOS } from '../idiomas/textos';
import type { Idioma, Secao } from '../idiomas/tipos';
import { Menu, type PropriedadesDoMenu } from '../ilhas/Menu';

interface Propriedades {
  idioma: Idioma;
  secoes: readonly Secao[];
  curriculo?: Curriculo;
}

export function LugarDoMenu({ idioma, secoes, curriculo }: Propriedades) {
  const textos = TEXTOS[idioma];
  const menu: PropriedadesDoMenu = {
    rotulo: textos.menu.rotulo,
    abrir: MENU,
    fechar: textos.menu.fechar,
    itens: secoes.map((secao) => ({ ancora: `#${secao}`, texto: textos.secoes[secao] })),
    curriculo: curriculo && { ...curriculo, texto: textos.topo.curriculo },
  };
  return (
    <div data-ilha="menu" data-propriedades={JSON.stringify(menu)}>
      <Menu
        rotulo={menu.rotulo}
        abrir={menu.abrir}
        fechar={menu.fechar}
        itens={menu.itens}
        curriculo={menu.curriculo}
      />
    </div>
  );
}
