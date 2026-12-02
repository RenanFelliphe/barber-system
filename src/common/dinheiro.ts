/**
 * Dinheiro é guardado como Float (decisão D7). Para evitar valores como
 * 39.900000000000006, todo valor é arredondado para 2 casas ao entrar e ao sair.
 */
export const arredondar = (valor: number) => Math.round(valor * 100) / 100;

export const somarPrecos = (itens: { precoCobrado: number }[]) =>
  arredondar(itens.reduce((soma, item) => soma + item.precoCobrado, 0));
