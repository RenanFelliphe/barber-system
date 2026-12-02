/**
 * Datas e horas no fuso das barbearias.
 *
 * O Brasil não tem horário de verão desde 2019, então America/Sao_Paulo é
 * sempre UTC-03:00. Assim a API calcula dias e horários do mesmo jeito em
 * qualquer servidor, independentemente do fuso da máquina.
 */
export const FUSO = 'America/Sao_Paulo';
const OFFSET = '-03:00';
const UM_DIA_MS = 24 * 60 * 60 * 1000;

export const REGEX_DATA = /^\d{4}-\d{2}-\d{2}$/;
export const REGEX_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** "14:30" no fuso da barbearia. */
export const hora = (d: Date) =>
  d.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: FUSO,
  });

/** "02/12 às 14:30" no fuso da barbearia. */
export const dataHora = (d: Date) =>
  `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: FUSO })} às ${hora(d)}`;

/** "AAAA-MM-DD" do dia em que `d` cai no fuso da barbearia. */
export const dataLocal = (d: Date) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSO,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);

/** Instante de `data` ("AAAA-MM-DD") às `hhmm` ("HH:MM") no fuso da barbearia. */
export const naData = (data: string, hhmm: string) =>
  new Date(`${data}T${hhmm}:00${OFFSET}`);

/** Intervalo [início, fim) do dia `data` no fuso da barbearia. */
export const intervaloDoDia = (data: string) => {
  const inicio = naData(data, '00:00');
  return { inicio, fim: new Date(inicio.getTime() + UM_DIA_MS) };
};

export const somarMinutos = (d: Date, minutos: number) =>
  new Date(d.getTime() + minutos * 60_000);
