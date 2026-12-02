import { Transform } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsPositive,
  IsString,
  Min,
} from 'class-validator';
import { arredondar } from '../../common/dinheiro.js';

export class CreateServicoDto {
  @IsString()
  @IsNotEmpty({ message: 'nome é obrigatório' })
  nome: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'number' ? arredondar(value) : value,
  )
  @IsNumber({}, { message: 'preco deve ser um número' })
  @IsPositive({ message: 'preco deve ser maior que zero' })
  preco: number;

  @IsInt({ message: 'duracaoMin deve ser um número inteiro de minutos' })
  @Min(5, { message: 'duracaoMin deve ser de pelo menos 5 minutos' })
  duracaoMin: number;
}
