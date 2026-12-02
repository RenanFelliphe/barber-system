import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, Matches } from 'class-validator';
import { REGEX_DATA } from '../../common/fuso.js';
import { StatusAgendamento } from '../../generated/prisma/enums.js';
import { booleano, listaDeTextos } from './transforms.js';

const MSG_DATA = 'deve estar no formato AAAA-MM-DD';

export class ListarAgendamentosDto {
  /** Um dia específico. */
  @IsOptional()
  @Matches(REGEX_DATA, { message: `data ${MSG_DATA}` })
  data?: string;

  /** Início do período (inclusive). */
  @IsOptional()
  @Matches(REGEX_DATA, { message: `de ${MSG_DATA}` })
  de?: string;

  /** Fim do período (inclusive). */
  @IsOptional()
  @Matches(REGEX_DATA, { message: `ate ${MSG_DATA}` })
  ate?: string;

  /** Um ou mais status: `?status=AGENDADO,FALTOU`. */
  @IsOptional()
  @Transform(listaDeTextos)
  @IsIn(Object.values(StatusAgendamento), {
    each: true,
    message: `status deve ser ${Object.values(StatusAgendamento).join(', ')}`,
  })
  status?: StatusAgendamento[];

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'profissionalId deve ser um número' })
  profissionalId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'clienteId deve ser um número' })
  clienteId?: number;

  /** Só os pendentes de finalização (AGENDADO com fim no passado). */
  @IsOptional()
  @Transform(booleano)
  @IsBoolean()
  pendentes?: boolean;
}
