import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CatalogCategory, InvoiceStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { CreateCatalogItemDto, CreateWriteOffDto } from './dto/billing.dto';

export function computeBedDays(admittedAt: Date, endedAt: Date): number {
  const diffMs = Math.max(0, endedAt.getTime() - admittedAt.getTime());
  return Math.max(1, Math.ceil(diffMs / 86_400_000));
}

@Injectable()
export class BillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  listCatalog() {
    return this.prisma.serviceCatalogItem.findMany({
      where: { isActive: true },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
  }

  async createCatalogItem(dto: CreateCatalogItemDto) {
    const code = dto.code.trim().toUpperCase();
    const existing = await this.prisma.serviceCatalogItem.findUnique({
      where: { code },
    });
    if (existing) {
      throw new ConflictException(`Позиция каталога "${code}" уже существует.`);
    }

    return this.prisma.serviceCatalogItem.create({
      data: {
        code,
        name: dto.name.trim(),
        category: dto.category,
        unit: dto.unit?.trim() || 'шт',
        unitPrice: dto.unitPrice,
      },
    });
  }

  listWriteOffs(admissionId?: string) {
    return this.prisma.materialWriteOff.findMany({
      where: admissionId ? { admissionId } : undefined,
      orderBy: { writtenOffAt: 'desc' },
      include: {
        admission: {
          select: {
            id: true,
            admissionNumber: true,
            patient: {
              select: { lastName: true, firstName: true, middleName: true },
            },
          },
        },
        writtenOffBy: { select: { id: true, fullName: true } },
      },
    });
  }

  async createWriteOff(
    dto: CreateWriteOffDto,
    actorId?: string,
    actorEmail?: string,
  ) {
    const admission = await this.prisma.admission.findUnique({
      where: { id: dto.admissionId },
    });
    if (!admission) {
      throw new NotFoundException('Госпитализация не найдена.');
    }

    let itemName = dto.itemName?.trim() ?? '';
    let category = dto.category ?? CatalogCategory.CONSUMABLE;
    let unit = dto.unit?.trim() || 'шт';
    let unitPrice = dto.unitPrice ?? 0;

    if (dto.catalogItemId) {
      const catalogItem = await this.prisma.serviceCatalogItem.findUnique({
        where: { id: dto.catalogItemId },
      });
      if (!catalogItem) {
        throw new NotFoundException('Позиция каталога не найдена.');
      }
      itemName = catalogItem.name;
      category = catalogItem.category;
      unit = catalogItem.unit;
      unitPrice = Number(catalogItem.unitPrice);
    }

    if (!itemName) {
      throw new BadRequestException(
        'Укажите позицию каталога или наименование списания.',
      );
    }

    const totalPrice = Number((dto.quantity * unitPrice).toFixed(2));

    const writeOff = await this.prisma.materialWriteOff.create({
      data: {
        admissionId: dto.admissionId,
        catalogItemId: dto.catalogItemId ?? null,
        itemName,
        category,
        quantity: dto.quantity,
        unit,
        unitPrice,
        totalPrice,
        writtenOffById: actorId ?? null,
        notes: dto.notes?.trim() || null,
      },
    });

    await this.auditService.record({
      actorId,
      actorEmail,
      action: 'MATERIAL_WRITTEN_OFF',
      entityType: 'MaterialWriteOff',
      entityId: writeOff.id,
      metadata: {
        admissionId: dto.admissionId,
        itemName,
        quantity: dto.quantity,
        totalPrice,
      },
    });

    return writeOff;
  }

  listInvoices(admissionId?: string) {
    return this.prisma.invoice.findMany({
      where: admissionId ? { admissionId } : undefined,
      orderBy: { issuedAt: 'desc' },
      include: {
        admission: {
          select: {
            id: true,
            admissionNumber: true,
            status: true,
            patient: {
              select: {
                id: true,
                medicalCardNo: true,
                lastName: true,
                firstName: true,
                middleName: true,
              },
            },
          },
        },
      },
    });
  }

  async calculateAndIssueInvoice(
    admissionId: string,
    actorId?: string,
    actorEmail?: string,
  ) {
    const admission = await this.prisma.admission.findUnique({
      where: { id: admissionId },
      include: { materialWriteOffs: true },
    });
    if (!admission) {
      throw new NotFoundException('Госпитализация не найдена.');
    }

    const endedAt = admission.dischargedAt ?? new Date();
    const bedDaysCount = computeBedDays(admission.admittedAt, endedAt);
    const bedDayRate = Number(admission.bedDailyRate);
    const bedDayAmount = Number((bedDaysCount * bedDayRate).toFixed(2));

    let servicesAmount = 0;
    let proceduresAmount = 0;
    let materialsAmount = 0;

    for (const item of admission.materialWriteOffs) {
      const amount = Number(item.totalPrice);
      if (item.category === CatalogCategory.SERVICE) {
        servicesAmount += amount;
      } else if (item.category === CatalogCategory.PROCEDURE) {
        proceduresAmount += amount;
      } else {
        materialsAmount += amount;
      }
    }

    servicesAmount = Number(servicesAmount.toFixed(2));
    proceduresAmount = Number(proceduresAmount.toFixed(2));
    materialsAmount = Number(materialsAmount.toFixed(2));
    const totalAmount = Number(
      (
        bedDayAmount +
        servicesAmount +
        proceduresAmount +
        materialsAmount
      ).toFixed(2),
    );

    const invoiceNumber = `INV-${new Date().getFullYear()}-${Date.now()
      .toString()
      .slice(-6)}`;

    let invoice: Awaited<ReturnType<typeof this.prisma.invoice.create>>;
    try {
      invoice = await this.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`invoice:${admissionId}`}))`;

        const existingInvoice = await tx.invoice.findFirst({
          where: {
            admissionId,
            status: { in: [InvoiceStatus.ISSUED, InvoiceStatus.PAID] },
          },
          select: { id: true, invoiceNumber: true, status: true },
        });

        if (existingInvoice) {
          throw new ConflictException(
            `Счёт по данной госпитализации уже сформирован (${existingInvoice.invoiceNumber}, статус: ${existingInvoice.status}).`,
          );
        }

        return tx.invoice.create({
          data: {
            invoiceNumber,
            admissionId,
            bedDaysCount,
            bedDayAmount,
            servicesAmount,
            proceduresAmount,
            materialsAmount,
            totalAmount,
            status: InvoiceStatus.ISSUED,
          },
          include: {
            admission: {
              select: {
                id: true,
                admissionNumber: true,
                patient: {
                  select: {
                    id: true,
                    medicalCardNo: true,
                    lastName: true,
                    firstName: true,
                    middleName: true,
                  },
                },
              },
            },
          },
        });
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code?: string }).code === 'P2002'
      ) {
        throw new ConflictException(
          'Счёт по данной госпитализации уже сформирован. Повторное выставление запрещено.',
        );
      }
      throw error;
    }

    await this.auditService.record({
      actorId,
      actorEmail,
      action: 'INVOICE_ISSUED',
      entityType: 'Invoice',
      entityId: invoice.id,
      metadata: {
        invoiceNumber: invoice.invoiceNumber,
        admissionId,
        bedDaysCount,
        totalAmount,
      },
    });

    return invoice;
  }

  async updateInvoiceStatus(
    id: string,
    status: InvoiceStatus,
    actorId?: string,
    actorEmail?: string,
  ) {
    const existing = await this.prisma.invoice.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Счёт не найден.');
    }

    const updated = await this.prisma.invoice.update({
      where: { id },
      data: {
        status,
        paidAt: status === InvoiceStatus.PAID ? new Date() : existing.paidAt,
      },
    });

    await this.auditService.record({
      actorId,
      actorEmail,
      action: 'INVOICE_STATUS_UPDATED',
      entityType: 'Invoice',
      entityId: id,
      metadata: { from: existing.status, to: status },
    });

    return updated;
  }
}
