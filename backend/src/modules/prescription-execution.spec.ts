import {
  ConflictException,
  type ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrescriptionStatus } from '@prisma/client';
import {
  REQUIRED_PERMISSIONS_KEY,
  REQUIRED_ROLES_KEY,
} from '../common/security/permissions.decorator';
import { PermissionsGuard } from '../common/security/rbac.guard';
import { PrescriptionsService } from './prescriptions/prescriptions.service';

function makeContext(user: unknown): ExecutionContext {
  const req = {
    user,
    method: 'POST',
    url: '/api/v1/prescriptions/p-1/execute',
    ip: '127.0.0.1',
    headers: {},
  };
  return {
    getHandler: () => (() => undefined),
    getClass: () => Object,
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as unknown as ExecutionContext;
}

describe('Prescription execution RBAC (PermissionsGuard)', () => {
  const makeReflector = () =>
    ({
      getAllAndOverride: (key: string) => {
        if (key === REQUIRED_ROLES_KEY) return ['NURSE'];
        if (key === REQUIRED_PERMISSIONS_KEY) return ['prescriptions:execute'];
        return undefined;
      },
    }) as unknown as Reflector;

  it('allows NURSE with prescriptions:execute permission', () => {
    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    const guard = new PermissionsGuard(makeReflector(), audit as never);
    const ctx = makeContext({
      sub: 'nurse-1',
      email: 'nurse@dch.local',
      roleCode: 'NURSE',
      permissions: ['prescriptions:read', 'prescriptions:execute'],
    });
    expect(guard.canActivate(ctx)).toBe(true);
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('blocks DOCTOR with 403 and records audit', () => {
    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    const guard = new PermissionsGuard(makeReflector(), audit as never);
    const ctx = makeContext({
      sub: 'doc-1',
      email: 'doc@dch.local',
      roleCode: 'DOCTOR',
      permissions: ['prescriptions:read', 'prescriptions:write'],
    });
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'RBAC_ACCESS_DENIED' }),
    );
  });

  it('blocks ADMIN even with wildcard * permission and records audit', () => {
    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    const guard = new PermissionsGuard(makeReflector(), audit as never);
    const ctx = makeContext({
      sub: 'admin-1',
      email: 'admin@dch.local',
      roleCode: 'ADMIN',
      permissions: ['*'],
    });
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'RBAC_ACCESS_DENIED' }),
    );
  });
});

describe('PrescriptionsService.execute idempotency', () => {
  it('throws ConflictException (409) and records audit when prescription is already completed', async () => {
    const tx = {
      prescription: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'p-1', status: PrescriptionStatus.COMPLETED }),
      },
      prescriptionExecution: { create: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn((cb: (client: typeof tx) => unknown) => cb(tx)),
    };
    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    const service = new PrescriptionsService(prisma as never, audit as never);

    await expect(
      service.execute(
        'p-1',
        {},
        { sub: 'nurse-1', email: 'nurse@dch.local', roleCode: 'NURSE' },
      ),
    ).rejects.toThrow(ConflictException);

    expect(tx.prescriptionExecution.create).not.toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'PRESCRIPTION_EXECUTE_CONFLICT' }),
    );
  });

  it('blocks NURSE from editing prescription/dosage (403) and records audit', async () => {
    const prisma = {};
    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    const service = new PrescriptionsService(prisma as never, audit as never);

    await expect(
      service.update(
        'p-1',
        { dosage: '500 мл' },
        { sub: 'nurse-1', email: 'nurse@dch.local', roleCode: 'NURSE' },
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'PRESCRIPTION_EDIT_FORBIDDEN' }),
    );
  });

  it('blocks DOCTOR from editing or cancelling a COMPLETED prescription (409)', async () => {
    const prisma = {
      prescription: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'p-1',
          status: PrescriptionStatus.COMPLETED,
        }),
      },
    };
    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    const service = new PrescriptionsService(prisma as never, audit as never);

    await expect(
      service.update(
        'p-1',
        { dosage: '500 мл' },
        { sub: 'doc-1', email: 'doc@dch.local', roleCode: 'DOCTOR' },
      ),
    ).rejects.toThrow(ConflictException);

    await expect(
      service.updateStatus('p-1', PrescriptionStatus.CANCELLED, 'doc-1', 'doc@dch.local'),
    ).rejects.toThrow(ConflictException);
  });
});
