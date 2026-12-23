// Os desenhos da variação 4B: enfeites, todos fora do leitor de tela. A chave ligada, a fita e o
// disco da medalha, os cordões e o canto e a régua do cartão. O que eles dizem está em texto ao
// lado (Sobre.tsx).
import { useId } from 'react';

/** A chave desenhada de um acesso, ligada: não é um controle. */
export function Chave() {
  return (
    <svg className="sobre-chave" viewBox="0 0 48 28" aria-hidden="true">
      <rect className="sobre-chave-corpo" x="1" y="1" width="46" height="26" rx="13" />
      <circle className="sobre-chave-botao" cx="34" cy="14" r="10" />
    </svg>
  );
}

// Os três cordões. O desenho estica até as pontas, que o CSS põe em cada largura; o traço não
// estica com ele. O que chega à argola termina na horizontal, e o que chega ao crachá, de cima.
const CAMINHOS = {
  descendo: 'M100 0C100 70 0 20 0 100',
  ateAArgola: 'M100 0C70 100 25 100 0 100',
  // Sem o crachá, a argola fica embaixo do título: o cordão desce antes de chegar a ele.
  sobOTitulo: 'M100 0C97 0 98 100 95 100H0',
  ateOCracha: 'M100 0C40 0 0 10 0 100',
};

/**
 * Um cordão, com as pontas no lugar que o CSS dá pelo data-cordao: o da peça Autenticação, o que
 * segue da argola ao crachá e, no celular, o que leva do trilho à medalha.
 */
export function Cordao({ de }: { de: 'peca' | 'cracha' | 'trilho' }) {
  return (
    <svg
      className="sobre-cordao"
      data-cordao={de}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {de === 'peca' && <path className="sobre-cordao-descendo" d={CAMINHOS.descendo} />}
      {de === 'peca' && <path className="sobre-cordao-sob-o-titulo" d={CAMINHOS.sobOTitulo} />}
      {de !== 'cracha' && <path className="sobre-cordao-na-argola" d={CAMINHOS.ateAArgola} />}
      {de !== 'trilho' && <path className="sobre-cordao-no-cracha" d={CAMINHOS.ateOCracha} />}
    </svg>
  );
}

/** A medalha: a fita, que vai da argola ao disco, e o disco com a colocação. */
export function Medalha({ numero, lugar }: { numero: string; lugar: string }) {
  return (
    <div className="sobre-medalha" aria-hidden="true">
      <svg className="sobre-fita" viewBox="0 0 60 100" preserveAspectRatio="none">
        <path className="sobre-fita-de-tras" d="M27 0H39L60 100H35Z" />
        <path className="sobre-fita-da-frente" d="M21 0H38L26 100H0Z" />
      </svg>
      <span className="sobre-argola" />
      <svg className="sobre-disco" viewBox="0 0 208 208">
        <circle className="sobre-disco-corpo" cx="104" cy="104" r="102" />
        <circle className="sobre-disco-costura" cx="104" cy="104" r="88" />
        <text className="sobre-disco-numero" x="104" y="98">
          {numero}
        </text>
        <text className="sobre-disco-lugar" x="104" y="143">
          {lugar}
        </text>
      </svg>
    </div>
  );
}

// Um algarismo a cada 26 px.
const PASSO_DA_REGUA = 26;
const ALGARISMOS = '0123456789';

/** O canto cortado e a régua de números do cartão perfurado. */
export function EnfeitesDoCartao() {
  // De 0 a 9, repetido na largura do cartão. Escritos em fila, os algarismos pareceriam um
  // telefone para quem confere os dados pessoais das páginas (check:dados-pessoais).
  const regua = useId();
  return (
    <>
      <svg className="sobre-canto" viewBox="0 0 40 40" aria-hidden="true">
        <path className="sobre-canto-fundo" d="M0-3H43V40H40Z" />
        <path className="sobre-canto-corte" d="M0 0L40 40" />
      </svg>
      <svg className="sobre-regua" aria-hidden="true">
        <pattern
          id={regua}
          width={PASSO_DA_REGUA * ALGARISMOS.length}
          height="12"
          patternUnits="userSpaceOnUse"
        >
          <text x={[...ALGARISMOS].map((_, i) => 4 + PASSO_DA_REGUA * i).join(' ')} y="10">
            {ALGARISMOS}
          </text>
        </pattern>
        <rect width="100%" height="100%" fill={`url(#${regua})`} />
      </svg>
    </>
  );
}
