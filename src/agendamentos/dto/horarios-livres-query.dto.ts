import { Transform, Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsInt,
  IsOptional,
  Matches,
} from 'class-validator';
import { REGEX_DATA } from '../../common/fuso.js';
import { listaDeNumeros } from './transforms.js';

export class HorariosLivresQueryDto {
  @Matches(REGEX_DATA, { message: 'data deve estar no formato AAAA-MM-DD' })
  data: string;

  /** `?servicoIds=1,2`: a duração do atendimento é a soma das durações. */
  @Transform(listaDeNumeros)
  @ArrayNotEmpty({ message: 'Escolha ao menos um serviço (servicoIds)' })
  @ArrayUnique({ message: 'servicoIds não pode ter serviços repetidos' })
  @IsInt({ each: true, message: 'servicoIds deve conter apenas ids' })
  servicoIds: number[];

  /** Opcional: sem ele, considera todos os profissionais ativos. */
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'profissionalId deve ser um número' })
  profissionalId?: number;

  /** Opcional: tira os horários em que este cliente já tem atendimento. */
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'clienteId deve ser um número' })
  clienteId?: number;

  /** Opcional, para remarcação: o próprio agendamento não conta como ocupado. */
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'ignorarId deve ser um número' })
  ignorarId?: number;
}
