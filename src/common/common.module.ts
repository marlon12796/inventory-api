import { Global, Module } from '@nestjs/common';
import { PrismaService } from './infrastructure/prisma.service.js';
import { TenantGuard } from './infrastructure/tenant.guard.js';

@Global()
@Module({
  providers: [PrismaService, TenantGuard],
  exports: [PrismaService, TenantGuard],
})
export class CommonModule {}
