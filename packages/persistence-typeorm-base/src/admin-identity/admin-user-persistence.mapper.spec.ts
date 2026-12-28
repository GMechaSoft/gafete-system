import 'reflect-metadata';
import { AdminUser, PasswordCredential, type AdminUserState } from '@core/domain';
import { describe, expect, it } from 'vitest';
import { AdminUserPersistenceMapper } from './admin-user-persistence.mapper.js';

const mapper = new AdminUserPersistenceMapper();

describe('AdminUserPersistenceMapper', () => {
  it('keeps every field on a round trip', () => {
    const state: AdminUserState = {
      id: '019aed2c-6c00-7000-8000-000000000001',
      username: 'ana.perez',
      email: 'ana@example.com',
      role: 'HR_MANAGER',
      status: 'DISABLED',
      credential: PasswordCredential.reconstitute('$h', true, new Date('2026-12-29T05:00:00Z')),
      passkeys: [
        {
          credentialId: 'Y3JlZA',
          publicKey: 'a2V5',
          signatureCounter: 4_294_967_295,
          transports: ['internal', 'hybrid'],
          registeredAt: new Date('2026-12-28T15:00:00Z'),
        },
      ],
      createdAt: new Date('2026-12-28T15:00:00Z'),
    };

    const record = mapper.toPersistence(AdminUser.reconstitute(state));

    expect(record.passkeys[0]?.adminUserId).toBe(state.id);
    expect(mapper.toDomain(record)).toMatchObject(state);
  });
});
