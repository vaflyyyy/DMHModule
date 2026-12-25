import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './common/prisma/prisma.module';
import { loadAppConfig } from './config/app.config';
import { AdmissionsModule } from './modules/admissions/admissions.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { BedsModule } from './modules/beds/beds.module';
import { BillingModule } from './modules/billing/billing.module';
import { DepartmentsModule } from './modules/departments/departments.module';
import { DischargeModule } from './modules/discharge/discharge.module';
import { HealthModule } from './modules/health/health.module';
import { IntegrationsModule } from './modules/integrations/integrations.module';
import { NurseShiftsModule } from './modules/nurse-shifts/nurse-shifts.module';
import { ObservationsModule } from './modules/observations/observations.module';
import { PatientsModule } from './modules/patients/patients.module';
import { PrescriptionsModule } from './modules/prescriptions/prescriptions.module';
import { ReportsModule } from './modules/reports.module';
import { RolesModule } from './modules/roles/roles.module';
import { TreatmentsModule } from './modules/treatments/treatments.module';
import { UsersModule } from './modules/users/users.module';
import { WardsModule } from './modules/wards/wards.module';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [loadAppConfig],
      envFilePath: ['.env.local', '.env'],
    }),
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'backend',
    }),
    PrismaModule,
    AuditModule,
    IntegrationsModule,
    HealthModule,
    AuthModule,
    RolesModule,
    UsersModule,
    DepartmentsModule,
    WardsModule,
    BedsModule,
    PatientsModule,
    AdmissionsModule,
    TreatmentsModule,
    PrescriptionsModule,
    ObservationsModule,
    DischargeModule,
    BillingModule,
    NurseShiftsModule,
    ReportsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
