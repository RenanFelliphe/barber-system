import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import 'dayjs/locale/pt-br';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.locale('pt-br');

/** Tudo é exibido no fuso das barbearias, não no do computador. */
export const FUSO = 'America/Sao_Paulo';

export const noFuso = (data?: string | Date) => dayjs(data).tz(FUSO);

/** "AAAA-MM-DD" de hoje no fuso da barbearia. */
export const hojeISO = () => noFuso().format('YYYY-MM-DD');

export const somarDias = (data: string, dias: number) =>
  dayjs(data).add(dias, 'day').format('YYYY-MM-DD');

export const hora = (iso: string) => noFuso(iso).format('HH:mm');

export const dataCurta = (iso: string) => noFuso(iso).format('DD/MM');

export const dataHora = (iso: string) =>
  noFuso(iso).format('DD/MM [às] HH:mm');

const maiusculaInicial = (texto: string) =>
  texto.charAt(0).toUpperCase() + texto.slice(1);

/** "Terça-feira, 02 de dezembro" a partir de "AAAA-MM-DD". */
export const diaPorExtenso = (data: string) =>
  maiusculaInicial(dayjs(data).format('dddd, DD [de] MMMM'));

export const dataCompleta = (iso: string) => noFuso(iso).format('DD/MM/YYYY');

/** Rótulo curto do dia: Hoje, Amanhã, Ontem ou a data. */
export function rotuloDia(data: string) {
  const hoje = hojeISO();
  if (data === hoje) return 'Hoje';
  if (data === somarDias(hoje, 1)) return 'Amanhã';
  if (data === somarDias(hoje, -1)) return 'Ontem';
  return dayjs(data).format('ddd, DD/MM');
}

/** Instante ISO de "AAAA-MM-DD" + "HH:MM" no fuso da barbearia. */
export const instante = (data: string, hhmm: string) =>
  dayjs.tz(`${data} ${hhmm}`, FUSO).toISOString();

export const jaPassou = (iso: string) => new Date(iso).getTime() <= Date.now();

export const dinheiro = (valor: number) =>
  valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function duracao(minutos: number) {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (!h) return `${m} min`;
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}

export const somenteDigitos = (texto: string) => texto.replace(/\D/g, '');

/** Máscara progressiva: (11) 99999-9999 ou (11) 9999-9999. */
export function telefone(valor: string) {
  const d = somenteDigitos(valor).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10)
    return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export function cnpj(valor: string) {
  const v = valor.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  if (v.length !== 14) return valor;
  return `${v.slice(0, 2)}.${v.slice(2, 5)}.${v.slice(5, 8)}/${v.slice(8, 12)}-${v.slice(12)}`;
}

export function saudacao() {
  const h = noFuso().hour();
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

/** "AAAA-MM-DD" do instante ISO no fuso da barbearia. */
export const dataISO = (iso: string) => noFuso(iso).format('YYYY-MM-DD');
