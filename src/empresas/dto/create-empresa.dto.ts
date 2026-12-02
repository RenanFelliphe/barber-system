import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';
import { REGEX_HORA } from '../../common/fuso.js';

const normalizarCnpj = ({ value }: { value: unknown }) => {
  return typeof value === 'string'
    ? value.replace(/[./-]/g, '').toUpperCase()
    : value;
};

export class CreateEmpresaDto {
  @IsString()
  @IsNotEmpty({ message: 'nome é obrigatório' })
  nome: string;

  @Transform(normalizarCnpj)
  @Matches(/^[A-Z0-9]{12}\d{2}$/, {
    message: 'CNPJ deve ter 12 letras ou números seguidos de 2 dígitos',
  })
  cnpj: string;

  @IsOptional()
  @IsString()
  telefone?: string;

  @IsOptional()
  @Matches(REGEX_HORA, { message: 'horaAbertura deve estar no formato HH:MM' })
  horaAbertura?: string;

  @IsOptional()
  @Matches(REGEX_HORA, {
    message: 'horaFechamento deve estar no formato HH:MM',
  })
  horaFechamento?: string;
}
