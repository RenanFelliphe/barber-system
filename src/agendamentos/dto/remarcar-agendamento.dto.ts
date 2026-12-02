import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateAgendamentoDto } from './create-agendamento.dto.js';

/** Remarcação: troca horário, profissional e/ou serviços. O cliente não muda. */
export class RemarcarAgendamentoDto extends PartialType(
  OmitType(CreateAgendamentoDto, ['clienteId'] as const),
) {}
