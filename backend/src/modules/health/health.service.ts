import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  DCH_MIS_ADAPTER,
  type DchMisAdapterPort,
} from '../integrations/dch-mis.port';

@Injectable()
export class HealthService {
  private readonly startedAt = Date.now();

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    @Inject(DCH_MIS_ADAPTER)
    private readonly dchMisAdapter: DchMisAdapterPort,
  ) {}

  async getHealth() {
    const [database, dchIntegration] = await Promise.all([
      this.prisma.checkConnection(),
      this.dchMisAdapter.getStatus(),
    ]);

    return {
      status: database.status === 'connected' ? 'ok' : 'degraded',
      service: 'dch-day-hospital-backend',
      version: '0.1.0',
      environment: this.configService.get<string>('NODE_ENV') ?? 'development',
      uptimeSeconds: Math.floor((Date.now() - this.startedAt) / 1000),
      timestamp: new Date().toISOString(),
      dependencies: {
        database,
        dchIntegration,
      },
    };
  }
}
