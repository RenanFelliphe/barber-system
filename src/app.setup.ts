import { INestApplication } from '@nestjs/common';
import { PrismaExceptionFilter } from './common/prisma-exception.filter.js';
import { criarValidationPipe } from './common/validation.js';

/** Configuração global da API, usada pelo main.ts e pelos testes e2e. */
export function configurarApp(app: INestApplication) {
  // O front roda em outra porta. FRONT_URL aceita várias origens separadas por vírgula.
  app.enableCors({
    origin: (process.env.FRONT_URL ?? 'http://localhost:5173')
      .split(',')
      .map((origem) => origem.trim()),
  });

  app.useGlobalPipes(criarValidationPipe());
  app.useGlobalFilters(new PrismaExceptionFilter());

  return app;
}
