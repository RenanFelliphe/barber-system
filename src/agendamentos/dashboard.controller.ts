import { Controller, Get } from '@nestjs/common';
import { AgendamentosService } from './agendamentos.service.js';
import { EmpresaId } from '../common/empresa-id.decorator.js';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly agendamentosService: AgendamentosService) {}

  @Get('resumo')
  resumo(@EmpresaId() empresaId: number) {
    return this.agendamentosService.resumo(empresaId);
  }
}
