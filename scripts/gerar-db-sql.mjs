// Gera o prisma/db.sql a partir do schema.prisma, no padrão do projeto:
// cabeçalho com as instruções e sem os comentários automáticos do Prisma.
import { execSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const cabecalho = `/* 

CREATE DATABASE barbearia;
USE barbearia; 

Códigos
Executar -> mysql -u root -p barbearia < prisma/db.sql
Gerar um novo db.sql -> pnpm db:sql

*/

`;

const pasta = mkdtempSync(join(tmpdir(), 'db-sql-'));
const temporario = join(pasta, 'db.sql');

try {
  // Se o comando falhar, o db.sql atual não é alterado.
  execSync(
    `prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script --output "${temporario}"`,
    { stdio: 'inherit' },
  );

  const sql = readFileSync(temporario, 'utf8').replace(/^-- \w+\r?\n/gm, '');

  writeFileSync('prisma/db.sql', cabecalho + sql);
  console.log('prisma/db.sql atualizado.');
} finally {
  rmSync(pasta, { recursive: true, force: true });
}
