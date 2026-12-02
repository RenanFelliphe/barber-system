import { Module } from '@nestjs/common';
import { AgendamentosService } from './agendamentos.service.js';
import { AgendamentosController } from './agendamentos.controller.js';
import { DashboardController } from './dashboard.controller.js';
import { EmpresasModule } from '../empresas/empresas.module.js';

@Module({
  controllers: [AgendamentosController, DashboardController],
  providers: [AgendamentosService],
  imports: [EmpresasModule],
})
export class AgendamentosModule {}
