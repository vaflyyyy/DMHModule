import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  DchContractDescriptor,
  DchEmrSlot,
  DchExternalPatientRef,
  DchIntegrationHealth,
  DchMisAdapterPort,
  DchWarehouseStockItem,
} from './dch-mis.port';

/**
 * Честный адаптер по умолчанию для МИС Digital Clinic Hub.
 * До получения официальной документации API не имитирует подключение
 * и не выполняет фиктивные запросы.
 */
@Injectable()
export class UnconfiguredDchMisAdapter implements DchMisAdapterPort {
  constructor(private readonly configService: ConfigService) {}

  async getStatus(): Promise<DchIntegrationHealth> {
    const enabled = this.configService.get<string>('DCH_MIS_ENABLED') === 'true';
    const baseUrl = (this.configService.get<string>('DCH_MIS_BASE_URL') ?? '').trim();
    const apiKey = (this.configService.get<string>('DCH_MIS_API_KEY') ?? '').trim();

    if (!enabled) {
      return {
        provider: 'DCH_MIS',
        status: 'disabled',
        documentationStatus: 'pending',
        message:
          'Интеграция с МИС Digital Clinic Hub отключена (ожидается спецификация API).',
        baseUrlConfigured: Boolean(baseUrl),
        apiKeyConfigured: Boolean(apiKey),
        checkedAt: new Date().toISOString(),
      };
    }

    return {
      provider: 'DCH_MIS',
      status: 'not_configured',
      documentationStatus: 'pending',
      message:
        'Адаптер DCH MIS API ещё не реализован: документация внешней МИС не предоставлена.',
      baseUrlConfigured: Boolean(baseUrl),
      apiKeyConfigured: Boolean(apiKey),
      checkedAt: new Date().toISOString(),
    };
  }

  getContracts(): DchContractDescriptor[] {
    return [
      {
        domain: 'EMR',
        title: 'ЭМК пациента и направления',
        status: 'WAITING_FOR_DCH_API',
        operations: ['findPatientByExternalId', 'pushAdmissionEvent'],
        requiredFromCustomer: 'Swagger/OpenAPI ЭМК, формат ID пациента, эндпоинт событий госпитализации.',
      },
      {
        domain: 'SCHEDULE',
        title: 'Расписание и плановые госпитализации',
        status: 'WAITING_FOR_DCH_API',
        operations: ['fetchReferralSchedule'],
        requiredFromCustomer: 'Эндпоинт расписания направлений в дневной стационар и вебхуки изменений.',
      },
      {
        domain: 'WAREHOUSE',
        title: 'Склад медикаментов и расходников DCH',
        status: 'WAITING_FOR_DCH_API',
        operations: ['checkWarehouseStock'],
        requiredFromCustomer: 'Справочник номенклатуры (SKU), остатки по отделениям, API резервирования/списания.',
      },
      {
        domain: 'BILLING',
        title: 'Внешний биллинг DCH',
        status: 'WAITING_FOR_DCH_API',
        operations: ['exportInvoiceToBilling'],
        requiredFromCustomer: 'Прайс-лист услуг/койко-дней, эндпоинт выгрузки счетов и статусов оплаты.',
      },
      {
        domain: 'AUDIT',
        title: 'Централизованный журнал аудита DCH',
        status: 'WAITING_FOR_DCH_API',
        operations: ['forwardAuditEvent'],
        requiredFromCustomer: 'Формат событий SIEM/аудита и транспорт доставки (REST/Kafka).',
      },
    ];
  }

  async findPatientByExternalId(
    _externalMisId: string,
  ): Promise<DchExternalPatientRef | null> {
    throw new ServiceUnavailableException(
      'Интеграция с ЭМК Digital Clinic Hub не настроена: спецификация API не предоставлена.',
    );
  }

  async pushAdmissionEvent(_payload: {
    admissionNumber: string;
    patientExternalMisId?: string;
    event: 'ADMITTED' | 'DISCHARGED' | 'CANCELLED';
    occurredAt: string;
  }): Promise<void> {
    throw new ServiceUnavailableException(
      'Отправка событий в МИС Digital Clinic Hub недоступна: адаптер не реализован до получения документации API.',
    );
  }

  async fetchReferralSchedule(_dateIso: string): Promise<DchEmrSlot[]> {
    throw new ServiceUnavailableException(
      'Интеграция с расписанием DCH недоступна: спецификация API не предоставлена.',
    );
  }

  async checkWarehouseStock(
    _externalSku: string,
  ): Promise<DchWarehouseStockItem | null> {
    throw new ServiceUnavailableException(
      'Интеграция со складом DCH недоступна: спецификация API не предоставлена.',
    );
  }

  async exportInvoiceToBilling(_payload: {
    invoiceNumber: string;
    admissionNumber: string;
    totalAmount: number;
  }): Promise<void> {
    throw new ServiceUnavailableException(
      'Выгрузка счёта во внешний биллинг DCH недоступна: спецификация API не предоставлена.',
    );
  }

  async forwardAuditEvent(_payload: {
    action: string;
    entityType: string;
    entityId?: string;
    occurredAt: string;
  }): Promise<void> {
    throw new ServiceUnavailableException(
      'Передача событий в общий аудит DCH недоступна: спецификация API не предоставлена.',
    );
  }
}
