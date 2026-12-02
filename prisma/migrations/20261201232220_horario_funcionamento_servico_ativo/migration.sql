-- AlterTable
ALTER TABLE `empresas` ADD COLUMN `horaAbertura` VARCHAR(5) NOT NULL DEFAULT '09:00',
    ADD COLUMN `horaFechamento` VARCHAR(5) NOT NULL DEFAULT '19:00';

-- AlterTable
ALTER TABLE `servicos` ADD COLUMN `ativo` BOOLEAN NOT NULL DEFAULT true;
