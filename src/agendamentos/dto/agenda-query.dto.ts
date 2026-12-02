import { Type } from 'class-transformer';
import { IsInt, Matches } from 'class-validator';
import { REGEX_DATA } from '../../common/fuso.js';

export class AgendaQueryDto {
  @Type(() => Number)
  @IsInt({ message: 'profissionalId é obrigatório' })
  profissionalId: number;

  @Matches(REGEX_DATA, { message: 'data deve estar no formato AAAA-MM-DD' })
  data: string;
}
