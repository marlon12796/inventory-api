import { Injectable } from '@nestjs/common';
import { PrismaService } from './common/infrastructure/prisma.service.js';

@Injectable()
export class AppService {
  constructor(private readonly prisma: PrismaService) {}

  async getHealth() {
    // Validar conexión real a base de datos como parte del Walking Skeleton
    await this.prisma.$queryRaw`SELECT 1`;
    return {
      status: 'ok',
      service: 'inventory-api',
      environment: process.env.APP_ENV ?? 'local',
      uptimeSeconds: Math.floor(process.uptime()),
      prisma: 'v7',
      timestamp: new Date().toISOString(),
      database: 'connected',
    };
  }
}
