// A marca do site: o primeiro nome, em caixa alta pelo CSS. No início é enfeite, porque o h1 já diz
// o nome inteiro; na página não encontrada, é o link que leva ao início.

/** O primeiro nome e o resto: "Pessoa" e "Fictícia". */
export function partesDoNome(nome: string): [primeiro: string, resto: string] {
  const [primeiro = '', ...resto] = nome.trim().split(/\s+/);
  return [primeiro, resto.join(' ')];
}

/** No meio do cabeçalho, abaixo de 1000 px. No desktop, a marca vai no meio do menu (Menu.tsx). */
export function Marca({ nome }: { nome: string }) {
  return (
    <span className="marca marca-do-celular" aria-hidden="true">
      {partesDoNome(nome)[0]}
    </span>
  );
}

/** Mostra só a marca; quem ouve recebe o nome inteiro. */
export function LinkDaMarca({ nome, href }: { nome: string; href: string }) {
  const [primeiro, resto] = partesDoNome(nome);
  return (
    <a className="marca marca-link" href={href}>
      {primeiro}
      {resto && <span className="so-leitor"> {resto}</span>}
    </a>
  );
}
