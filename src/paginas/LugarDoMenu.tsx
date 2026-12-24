// O lugar da ilha do menu: os links das seções que existem, já no HTML. O data-propriedades
// leva ao navegador o que a ilha precisa para se montar por cima dele (ilhas.tsx).
import { MENU, TEXTOS } from '../idiomas/textos';
import type { Idioma, Secao } from '../idiomas/tipos';
import { Menu, type PropriedadesDoMenu } from '../ilhas/Menu';

// O menu do desenho leva só a estas: a marca fica entre as duas metades, também quando falta uma
// seção. O contato é o último da lista no celular e um botão à parte no desktop.
const ANTES_DA_MARCA: readonly Secao[] = ['projetos', 'habilidades'];
const DEPOIS_DA_MARCA: readonly Secao[] = ['experiencia', 'sobre-mim'];

interface Propriedades {
  idioma: Idioma;
  /** As seções que a página tem. */
  secoes: readonly Secao[];
  marca: string;
}

export function LugarDoMenu({ idioma, secoes, marca }: Propriedades) {
  const textos = TEXTOS[idioma];
  const links = (metade: readonly Secao[]) =>
    metade
      .filter((secao) => secoes.includes(secao))
      .map((secao) => ({ ancora: `#${secao}`, texto: textos.secoes[secao] }));
  const menu: PropriedadesDoMenu = {
    rotulo: textos.menu.rotulo,
    abrir: MENU,
    fechar: textos.menu.fechar,
    marca,
    antes: links(ANTES_DA_MARCA),
    depois: links(DEPOIS_DA_MARCA),
    contato: textos.secoes.contato,
  };
  return (
    <div className="menu-lugar" data-ilha="menu" data-propriedades={JSON.stringify(menu)}>
      <Menu
        rotulo={menu.rotulo}
        abrir={menu.abrir}
        fechar={menu.fechar}
        marca={menu.marca}
        antes={menu.antes}
        depois={menu.depois}
        contato={menu.contato}
      />
    </div>
  );
}
