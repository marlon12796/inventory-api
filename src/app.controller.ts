import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AppService } from './app.service.js';

@ApiTags('Health')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get('health')
  @ApiOperation({ summary: 'Verificar estado del servicio y conexión a PostgreSQL' })
  @ApiResponse({ status: 200, description: 'Servicio operando correctamente' })
  getHealth() {
    return this.appService.getHealth();
  }
}
