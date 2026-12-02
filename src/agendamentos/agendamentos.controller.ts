import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  ParseIntPipe,
  Query,
} from '@nestjs/common';
import { AgendamentosService } from './agendamentos.service.js';
import { CreateAgendamentoDto } from './dto/create-agendamento.dto.js';
import { RemarcarAgendamentoDto } from './dto/remarcar-agendamento.dto.js';
import { UpdateStatusDto } from './dto/update-status.dto.js';
import { ListarAgendamentosDto } from './dto/listar-agendamentos.dto.js';
import { HorariosLivresQueryDto } from './dto/horarios-livres-query.dto.js';
import { AgendaQueryDto } from './dto/agenda-query.dto.js';
import { EmpresaId } from '../common/empresa-id.decorator.js';

/**
 * Não existe DELETE: cancelar substitui a exclusão e preserva o histórico (D4).
 * As rotas fixas (horarios-livres, agenda) vêm antes de `:id`.
 */
@Controller('agendamentos')
export class AgendamentosController {
  constructor(private readonly agendamentosService: AgendamentosService) {}

  @Get('horarios-livres')
  horariosLivres(
    @EmpresaId() empresaId: number,
    @Query() query: HorariosLivresQueryDto,
  ) {
    return this.agendamentosService.horariosLivres(empresaId, query);
  }

  @Get('agenda')
  agenda(@EmpresaId() empresaId: number, @Query() query: AgendaQueryDto) {
    return this.agendamentosService.agenda(empresaId, query);
  }

  @Post()
  create(@EmpresaId() empresaId: number, @Body() dto: CreateAgendamentoDto) {
    return this.agendamentosService.create(empresaId, dto);
  }

  @Get()
  findAll(
    @EmpresaId() empresaId: number,
    @Query() filtros: ListarAgendamentosDto,
  ) {
    return this.agendamentosService.findAll(empresaId, filtros);
  }

  @Get(':id')
  findOne(
    @EmpresaId() empresaId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.agendamentosService.findOne(empresaId, id);
  }

  @Patch(':id/status')
  atualizarStatus(
    @EmpresaId() empresaId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateStatusDto,
  ) {
    return this.agendamentosService.atualizarStatus(empresaId, id, dto);
  }

  @Patch(':id')
  remarcar(
    @EmpresaId() empresaId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RemarcarAgendamentoDto,
  ) {
    return this.agendamentosService.remarcar(empresaId, id, dto);
  }
}
