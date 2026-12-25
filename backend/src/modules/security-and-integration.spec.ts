import { ConfigService } from '@nestjs/config';
import { ServiceUnavailableException } from '@nestjs/common';
import {
  hashPassword,
  verifyPassword,
} from '../common/security/password.util';
import {
  signAccessToken,
  verifyAccessToken,
} from '../common/security/token.util';
import { UnconfiguredDchMisAdapter } from './integrations/unconfigured-dch-mis.adapter';

describe('Security utilities', () => {
  it('hashes and verifies passwords with scrypt', () => {
    const hash = hashPassword('StrongPass!2026');
    expect(hash.startsWith('scrypt:')).toBe(true);
    expect(hash).not.toContain('StrongPass!2026');
    expect(verifyPassword('StrongPass!2026', hash)).toBe(true);
    expect(verifyPassword('WrongPass', hash)).toBe(false);
  });

  it('signs and verifies access tokens and rejects tampering', () => {
    const secret = 'test-secret-for-unit-tests-only-1234567890';
    const token = signAccessToken(
      {
        sub: 'user-1',
        email: 'doctor@dch.local',
        roleCode: 'DOCTOR',
        permissions: ['patients:read'],
      },
      secret,
      300,
    );

    const payload = verifyAccessToken(token, secret);
    expect(payload?.sub).toBe('user-1');
    expect(payload?.roleCode).toBe('DOCTOR');
    expect(verifyAccessToken(`${token}x`, secret)).toBeNull();
    expect(verifyAccessToken(token, 'different-secret')).toBeNull();
  });
});

describe('UnconfiguredDchMisAdapter', () => {
  it('reports disabled status honestly when integration is disabled', async () => {
    const config = new ConfigService({ DCH_MIS_ENABLED: 'false' });
    const adapter = new UnconfiguredDchMisAdapter(config);
    const status = await adapter.getStatus();

    expect(status.provider).toBe('DCH_MIS');
    expect(status.status).toBe('disabled');
    expect(status.documentationStatus).toBe('pending');
  });

  it('throws ServiceUnavailableException instead of faking MIS sync', async () => {
    const config = new ConfigService({ DCH_MIS_ENABLED: 'true' });
    const adapter = new UnconfiguredDchMisAdapter(config);

    await expect(adapter.findPatientByExternalId('ext-1')).rejects.toThrow(
      ServiceUnavailableException,
    );
    await expect(
      adapter.pushAdmissionEvent({
        admissionNumber: 'ADM-1',
        event: 'ADMITTED',
        occurredAt: new Date().toISOString(),
      }),
    ).rejects.toThrow(ServiceUnavailableException);
  });
});
