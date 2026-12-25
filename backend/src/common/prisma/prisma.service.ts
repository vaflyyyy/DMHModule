import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

export type DatabaseHealthStatus = 'connected' | 'disconnected' | 'not_configured';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);
  private connected = false;

  async onModuleInit(): Promise<void> {
    if (!process.env.DATABASE_URL) {
      this.logger.warn(
        'DATABASE_URL не задан. Backend запущен без подключения к PostgreSQL.',
      );
      return;
    }

    try {
      await this.$connect();
      this.connected = true;
      this.logger.log('Подключение к PostgreSQL установлено.');
    } catch (error) {
      this.connected = false;
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Не удалось подключиться к PostgreSQL при старте: ${message}`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.connected) {
      await this.$disconnect();
      this.connected = false;
    }
  }

  isDatabaseConfigured(): boolean {
    return Boolean(process.env.DATABASE_URL);
  }

  async checkConnection(): Promise<{
    status: DatabaseHealthStatus;
    latencyMs?: number;
    error?: string;
  }> {
    if (!this.isDatabaseConfigured()) {
      return {
        status: 'not_configured',
        error: 'Переменная окружения DATABASE_URL не задана.',
      };
    }

    const startedAt = Date.now();
    try {
      await this.$queryRaw`SELECT 1`;
      this.connected = true;
      return {
        status: 'connected',
        latencyMs: Date.now() - startedAt,
      };
    } catch (error) {
      this.connected = false;
      return {
        status: 'disconnected',
        latencyMs: Date.now() - startedAt,
        error: error instanceof Error ? error.message : 'Ошибка подключения к БД',
      };
    }
  }
}
