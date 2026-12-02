import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { Prisma } from '../generated/prisma/client.js';

const ERROS_CONHECIDOS: Record<
  string,
  { status: HttpStatus; message: string }
> = {
  P2002: { status: HttpStatus.CONFLICT, message: 'Registro duplicado' },
  P2003: {
    status: HttpStatus.CONFLICT,
    message: 'Registro em uso por outros dados',
  },
  P2025: { status: HttpStatus.NOT_FOUND, message: 'Registro não encontrado' },
};

const NOMES_STATUS: Partial<Record<HttpStatus, string>> = {
  [HttpStatus.CONFLICT]: 'Conflict',
  [HttpStatus.NOT_FOUND]: 'Not Found',
  [HttpStatus.SERVICE_UNAVAILABLE]: 'Service Unavailable',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'Internal Server Error',
};

/**
 * Converte erros do Prisma em respostas no mesmo formato das exceções do Nest
 * ({ statusCode, message, error }), com mensagens que o atendente entende.
 */
@Catch(
  Prisma.PrismaClientKnownRequestError,
  Prisma.PrismaClientInitializationError,
)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(
    exception:
      | Prisma.PrismaClientKnownRequestError
      | Prisma.PrismaClientInitializationError,
    host: ArgumentsHost,
  ) {
    const response = host.switchToHttp().getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Erro inesperado ao acessar o banco de dados';

    if (exception instanceof Prisma.PrismaClientInitializationError) {
      status = HttpStatus.SERVICE_UNAVAILABLE;
      message = 'Banco de dados indisponível. Tente novamente em instantes';
    } else if (ERROS_CONHECIDOS[exception.code]) {
      ({ status, message } = ERROS_CONHECIDOS[exception.code]);
    }

    if (status >= 500) {
      this.logger.error(exception.message, exception.stack);
    }

    response
      .status(status)
      .json({ statusCode: status, message, error: NOMES_STATUS[status] });
  }
}
