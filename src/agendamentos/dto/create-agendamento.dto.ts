import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsInt,
} from 'class-validator';

export class CreateAgendamentoDto {
  @IsInt({ message: 'clienteId é obrigatório' })
  clienteId: number;

  @IsInt({ message: 'profissionalId é obrigatório' })
  profissionalId: number;

  @IsDateString(
    {},
    { message: 'inicio deve ser uma data/hora válida (ISO 8601)' },
  )
  inicio: string;

  @IsArray({ message: 'servicoIds deve ser uma lista' })
  @ArrayNotEmpty({ message: 'Escolha ao menos um serviço' })
  @ArrayUnique({ message: 'servicoIds não pode ter serviços repetidos' })
  @IsInt({ each: true, message: 'servicoIds deve conter apenas ids' })
  servicoIds: number[];
}
