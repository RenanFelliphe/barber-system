import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateEmpresaDto } from './dto/create-empresa.dto.js';
import { UpdateEmpresaDto } from './dto/update-empresa.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';

const HORA_ABERTURA_PADRAO = '09:00';
const HORA_FECHAMENTO_PADRAO = '19:00';

@Injectable()
export class EmpresasService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateEmpresaDto) {
    await this.validaCnpjDisponivel(dto.cnpj);
    this.validaHorario(
      dto.horaAbertura ?? HORA_ABERTURA_PADRAO,
      dto.horaFechamento ?? HORA_FECHAMENTO_PADRAO,
    );

    return this.prisma.empresa.create({ data: dto });
  }

  findAll(somenteAtivas = false) {
    return this.prisma.empresa.findMany({
      where: somenteAtivas ? { ativa: true } : undefined,
      orderBy: { nome: 'asc' },
    });
  }

  async findOne(id: number, db: Prisma.TransactionClient = this.prisma) {
    const empresa = await db.empresa.findUnique({
      where: { id },
    });

    if (!empresa) {
      throw new NotFoundException('Empresa não encontrada');
    }

    return empresa;
  }

  async update(id: number, dto: UpdateEmpresaDto) {
    const empresa = await this.findOne(id);

    if (dto.cnpj && dto.cnpj !== empresa.cnpj) {
      await this.validaCnpjDisponivel(dto.cnpj);
    }
    this.validaHorario(
      dto.horaAbertura ?? empresa.horaAbertura,
      dto.horaFechamento ?? empresa.horaFechamento,
    );

    return this.prisma.empresa.update({ where: { id }, data: dto });
  }

  async validarEmpresaAtiva(
    id: number,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const empresa = await this.findOne(id, db);
    if (!empresa.ativa) {
      throw new BadRequestException(
        'Empresa inativa. Escolha outra empresa para continuar',
      );
    }

    return empresa;
  }

  private async validaCnpjDisponivel(cnpj: string) {
    const existe = await this.prisma.empresa.findUnique({ where: { cnpj } });

    if (existe) {
      throw new ConflictException('Já existe empresa com este CNPJ');
    }
  }

  /** "HH:MM" se compara como texto, então basta a comparação de strings. */
  private validaHorario(abertura: string, fechamento: string) {
    if (abertura >= fechamento) {
      throw new BadRequestException(
        'Horário de abertura deve ser antes do horário de fechamento',
      );
    }
  }
}
