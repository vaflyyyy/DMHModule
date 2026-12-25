import { existsSync } from 'node:fs';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { CreateDischargeTemplateDto } from './dto/discharge.dto';

const WINDOWS_ARIAL_FONT = 'C:\\Windows\\Fonts\\arial.ttf';
const WINDOWS_ARIAL_BOLD_FONT = 'C:\\Windows\\Fonts\\arialbd.ttf';

@Injectable()
export class DischargeService {
  constructor(private readonly prisma: PrismaService) {}

  listTemplates() {
    return this.prisma.dischargeTemplate.findMany({
      where: { isActive: true },
      orderBy: { title: 'asc' },
    });
  }

  async createTemplate(dto: CreateDischargeTemplateDto) {
    const code = dto.code.trim().toUpperCase();
    const existing = await this.prisma.dischargeTemplate.findUnique({
      where: { code },
    });
    if (existing) {
      throw new ConflictException(`Шаблон с кодом "${code}" уже существует.`);
    }

    return this.prisma.dischargeTemplate.create({
      data: {
        code,
        title: dto.title.trim(),
        diagnosisCode: dto.diagnosisCode?.trim() || null,
        summaryTemplate: dto.summaryTemplate.trim(),
        recommendationsTemplate: dto.recommendationsTemplate.trim(),
      },
    });
  }

  async generateSummaryPdf(admissionId: string): Promise<{
    filename: string;
    buffer: Buffer;
  }> {
    const admission = await this.prisma.admission.findUnique({
      where: { id: admissionId },
      include: {
        patient: true,
        department: true,
        ward: true,
        bed: true,
        attendingDoctor: { select: { fullName: true, position: true } },
      },
    });

    if (!admission) {
      throw new NotFoundException('Госпитализация не найдена.');
    }

    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks: Buffer[] = [];

    const bufferPromise = new Promise<Buffer>((resolve, reject) => {
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
    });

    const hasArial = existsSync(WINDOWS_ARIAL_FONT);
    const hasArialBold = existsSync(WINDOWS_ARIAL_BOLD_FONT);
    if (hasArial) {
      doc.registerFont('Regular', WINDOWS_ARIAL_FONT);
      doc.font('Regular');
    }
    if (hasArialBold) {
      doc.registerFont('Bold', WINDOWS_ARIAL_BOLD_FONT);
    }

    const useBold = () => doc.font(hasArialBold ? 'Bold' : hasArial ? 'Regular' : 'Helvetica-Bold');
    const useRegular = () => doc.font(hasArial ? 'Regular' : 'Helvetica');

    const p = admission.patient;
    const fullName = [p.lastName, p.firstName, p.middleName]
      .filter(Boolean)
      .join(' ');
    const formatDt = (d?: Date | null) =>
      d ? d.toLocaleString('ru-RU') : '—';

    useBold().fontSize(15).text('DIGITAL CLINIC HUB — ДНЕВНОЙ СТАЦИОНАР', {
      align: 'center',
    });
    useRegular()
      .fontSize(11)
      .text('Выписной эпикриз пациента дневного стационара', { align: 'center' });
    doc.moveDown(1.2);

    useBold().fontSize(11).text(`Случай госпитализации: ${admission.admissionNumber}`);
    useRegular().fontSize(10.5);
    doc.text(`Отделение: ${admission.department.name}`);
    doc.text(`Палата / Койка: ${admission.ward.name} / ${admission.bed.code}`);
    doc.text(`Дата поступления: ${formatDt(admission.admittedAt)}`);
    doc.text(`Дата выписки: ${formatDt(admission.dischargedAt)}`);
    doc.moveDown(0.8);

    useBold().fontSize(11).text('Данные пациента');
    useRegular().fontSize(10.5);
    doc.text(`ФИО: ${fullName}`);
    doc.text(`Номер медкарты: ${p.medicalCardNo}`);
    doc.text(`Дата рождения: ${p.birthDate.toLocaleDateString('ru-RU')}`);
    doc.text(`Группа крови: ${p.bloodGroup ?? 'Не указана'}`);
    doc.text(`Аллергоанамнез: ${p.allergies ?? 'Не выявлено'}`);
    doc.moveDown(0.8);

    useBold().fontSize(11).text('Клинический диагноз и лечение');
    useRegular().fontSize(10.5);
    doc.text(
      `Диагноз: ${admission.diagnosisCode ? `${admission.diagnosisCode} — ` : ''}${admission.diagnosisText ?? 'Не указан'}`,
    );
    if (admission.treatmentPlan) {
      doc.text(`План лечения: ${admission.treatmentPlan}`);
    }
    doc.moveDown(0.8);

    useBold().fontSize(11).text('Итоговый эпикриз');
    useRegular()
      .fontSize(10.5)
      .text(admission.dischargeSummary ?? 'Состояние при выписке удовлетворительное.');
    doc.moveDown(0.8);

    useBold().fontSize(11).text('Рекомендации');
    useRegular()
      .fontSize(10.5)
      .text(admission.recommendations ?? 'Наблюдение у профильного специалиста по месту прикрепления.');
    doc.moveDown(1.5);

    doc.text(
      `Лечащий врач: ${admission.attendingDoctor?.fullName ?? 'Не назначен'}`,
    );
    doc.text(`Дата формирования документа: ${new Date().toLocaleString('ru-RU')}`);
    doc.moveDown(0.5);
    doc
      .fontSize(9)
      .text(
        'Примечание: расчётные тарифы стационара (₸) являются демонстрационными и подлежат согласованию с МИС Digital Clinic Hub.',
      );

    doc.end();
    const buffer = await bufferPromise;

    return {
      filename: `epicrisis-${admission.admissionNumber}.pdf`,
      buffer,
    };
  }
}
