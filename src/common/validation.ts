import {
  BadRequestException,
  ValidationError,
  ValidationPipe,
} from '@nestjs/common';

const coletarMensagens = (erros: ValidationError[]): string[] =>
  erros.flatMap((erro) => [
    ...Object.values(erro.constraints ?? {}),
    ...coletarMensagens(erro.children ?? []),
  ]);

/**
 * ValidationPipe global: junta todas as mensagens de validação num único texto,
 * pronto para ser mostrado ao atendente (ex.: "nome não pode ser vazio; ...").
 */
export const criarValidationPipe = () =>
  new ValidationPipe({
    whitelist: true,
    transform: true,
    exceptionFactory: (erros) =>
      new BadRequestException(
        [...new Set(coletarMensagens(erros))].join('; ') || 'Dados inválidos',
      ),
  });
