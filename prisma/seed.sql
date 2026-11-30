/*

Dados de teste (fictícios): 10 registros em cada tabela.
Use em um banco com as tabelas vazias.

Executar -> npx prisma db execute --file prisma/seed.sql

Os horários são gravados em UTC, como o Prisma faz (12:00 aqui = 09:00 em Brasília).

*/

SET NAMES utf8mb4;

START TRANSACTION;

INSERT INTO `empresas` (`id`, `nome`, `cnpj`, `telefone`, `ativa`, `criadoEm`) VALUES
    (1,  'Barbearia Navalha de Ouro', '11111111000101', '11930000001', true,  UTC_TIMESTAMP(3)),
    (2,  'Barbearia do Centro',       '22222222000102', '11930000002', true,  UTC_TIMESTAMP(3)),
    (3,  'Corte Fino',                '33333333000103', '11930000003', true,  UTC_TIMESTAMP(3)),
    (4,  'Dom Bigode',                '44444444000104', '11930000004', true,  UTC_TIMESTAMP(3)),
    (5,  'Barba Negra',               '55555555000105', '11930000005', true,  UTC_TIMESTAMP(3)),
    (6,  'Estilo Clássico',           '66666666000106', '11930000006', true,  UTC_TIMESTAMP(3)),
    (7,  'Tesoura de Prata',          '77777777000107', '11930000007', true,  UTC_TIMESTAMP(3)),
    (8,  'Barbearia São Jorge',       '88888888000108', '11930000008', true,  UTC_TIMESTAMP(3)),
    (9,  'Clube do Corte',            '99999999000109', '11930000009', true,  UTC_TIMESTAMP(3)),
    (10, 'Barbearia Antiga',          '10101010000110', NULL,          false, UTC_TIMESTAMP(3));

INSERT INTO `clientes` (`id`, `nome`, `telefone`, `empresaId`, `criadoEm`) VALUES
    (1,  'João Silva',       '11980000001', 1, UTC_TIMESTAMP(3)),
    (2,  'Pedro Santos',     '11980000002', 1, UTC_TIMESTAMP(3)),
    (3,  'Lucas Oliveira',   '11980000003', 1, UTC_TIMESTAMP(3)),
    (4,  'Mateus Souza',     '11980000004', 1, UTC_TIMESTAMP(3)),
    (5,  'Gabriel Lima',     '11980000005', 1, UTC_TIMESTAMP(3)),
    (6,  'Rafael Costa',     '11980000006', 2, UTC_TIMESTAMP(3)),
    (7,  'Bruno Almeida',    '11980000007', 2, UTC_TIMESTAMP(3)),
    (8,  'Felipe Pereira',   '11980000008', 2, UTC_TIMESTAMP(3)),
    (9,  'André Rodrigues',  '11980000009', 2, UTC_TIMESTAMP(3)),
    (10, 'Thiago Ferreira',  '11980000010', 2, UTC_TIMESTAMP(3));

INSERT INTO `profissionais` (`id`, `nome`, `ativo`, `empresaId`) VALUES
    (1,  'Carlos Mendes',     true,  1),
    (2,  'Marcos Ribeiro',    true,  1),
    (3,  'Diego Martins',     true,  1),
    (4,  'Renato Barbosa',    true,  1),
    (5,  'Sérgio Nunes',      false, 1),
    (6,  'Paulo Gomes',       true,  2),
    (7,  'Eduardo Rocha',     true,  2),
    (8,  'Vinícius Cardoso',  true,  2),
    (9,  'Leandro Teixeira',  true,  2),
    (10, 'Fábio Correia',     false, 2);

INSERT INTO `servicos` (`id`, `nome`, `preco`, `duracaoMin`, `empresaId`) VALUES
    (1,  'Corte masculino',     45.00, 30, 1),
    (2,  'Barba',               35.00, 30, 1),
    (3,  'Corte e barba',       70.00, 60, 1),
    (4,  'Sobrancelha',         20.00, 15, 1),
    (5,  'Pigmentação',         60.00, 45, 1),
    (6,  'Corte masculino',     40.00, 30, 2),
    (7,  'Barba',               30.00, 30, 2),
    (8,  'Corte infantil',      35.00, 30, 2),
    (9,  'Hidratação capilar',  50.00, 40, 2),
    (10, 'Platinado',          150.00, 90, 2);

INSERT INTO `agendamentos` (`id`, `inicio`, `fim`, `status`, `empresaId`, `clienteId`, `profissionalId`, `criadoEm`) VALUES
    (1,  '2026-11-27 12:00:00', '2026-11-27 12:30:00', 'CONCLUIDO', 1, 1,  5, UTC_TIMESTAMP(3)),
    (2,  '2026-11-28 13:00:00', '2026-11-28 13:30:00', 'FALTOU',    1, 2,  2, UTC_TIMESTAMP(3)),
    (3,  '2026-11-30 17:00:00', '2026-11-30 18:00:00', 'AGENDADO',  1, 3,  1, UTC_TIMESTAMP(3)),
    (4,  '2026-12-01 12:00:00', '2026-12-01 12:15:00', 'AGENDADO',  1, 4,  3, UTC_TIMESTAMP(3)),
    (5,  '2026-12-01 14:00:00', '2026-12-01 14:45:00', 'AGENDADO',  1, 5,  4, UTC_TIMESTAMP(3)),
    (6,  '2026-11-27 18:00:00', '2026-11-27 18:30:00', 'CONCLUIDO', 2, 6,  6, UTC_TIMESTAMP(3)),
    (7,  '2026-11-28 19:00:00', '2026-11-28 19:30:00', 'CANCELADO', 2, 7,  7, UTC_TIMESTAMP(3)),
    (8,  '2026-11-30 19:00:00', '2026-11-30 19:30:00', 'AGENDADO',  2, 8,  8, UTC_TIMESTAMP(3)),
    (9,  '2026-12-01 13:00:00', '2026-12-01 13:40:00', 'AGENDADO',  2, 9,  9, UTC_TIMESTAMP(3)),
    (10, '2026-12-02 17:00:00', '2026-12-02 18:30:00', 'AGENDADO',  2, 10, 6, UTC_TIMESTAMP(3));

INSERT INTO `agendamento_servicos` (`agendamentoId`, `servicoId`, `precoCobrado`) VALUES
    (1,  1,   45.00),
    (2,  2,   35.00),
    (3,  3,   70.00),
    (4,  4,   20.00),
    (5,  5,   60.00),
    (6,  6,   40.00),
    (7,  7,   30.00),
    (8,  8,   35.00),
    (9,  9,   50.00),
    (10, 10, 150.00);

COMMIT;
