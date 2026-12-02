/**
 * Query strings chegam como texto. Estas funções aceitam tanto
 * `?servicoIds=1,2` quanto `?servicoIds=1&servicoIds=2`.
 */
const paraLista = (value: unknown): string[] =>
  (Array.isArray(value) ? value : [value])
    .flatMap((v) => String(v).split(','))
    .map((v) => v.trim())
    .filter(Boolean);

export const listaDeNumeros = ({ value }: { value: unknown }) =>
  value === undefined ? undefined : paraLista(value).map(Number);

export const listaDeTextos = ({ value }: { value: unknown }) =>
  value === undefined
    ? undefined
    : paraLista(value).map((v) => v.toUpperCase());

export const booleano = ({ value }: { value: unknown }) =>
  value === undefined ? undefined : value === true || value === 'true';
