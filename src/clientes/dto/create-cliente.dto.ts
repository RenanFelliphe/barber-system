import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Matches } from 'class-validator';

/** Aceita "(11) 99999-9999" e guarda só os dígitos. */
export const somenteDigitos = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/\D/g, '') : value;

export class CreateClienteDto {
  @IsString()
  @IsNotEmpty({ message: 'nome é obrigatório' })
  nome: string;

  @Transform(somenteDigitos)
  @Matches(/^\d{10,11}$/, {
    message: 'Telefone deve ter DDD + número (10 ou 11 dígitos)',
  })
  telefone: string;
}
