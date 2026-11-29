import { Global, Module } from '@nestjs/common';
import { PrismaService } from './infrastructure/prisma.service.js';
import { TenantGuard } from './infrastructure/tenant.guard.js';
import { IDEMPOTENCY_MANAGER } from './application/idempotency.manager.js';
import { PrismaIdempotencyManager } from './infrastructure/prisma-idempotency.manager.js';

@Global()
@Module({
  providers: [
    PrismaService,
    TenantGuard,
    {
      provide: IDEMPOTENCY_MANAGER,
      useClass: PrismaIdempotencyManager,
    },
  ],
  exports: [PrismaService, TenantGuard, IDEMPOTENCY_MANAGER],
})
export class CommonModule {}
