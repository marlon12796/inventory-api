import {
  CanActivate,
  ExecutionContext,
  Injectable,
  BadRequestException,
} from '@nestjs/common';
import { Request } from 'express';

export const EMPRESA_ID_HEADER = 'x-empresa-id';

export interface RequestWithEmpresa extends Request {
  empresaId?: string;
}

@Injectable()
export class TenantGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestWithEmpresa>();
    const empresaId = request.headers[EMPRESA_ID_HEADER];

    if (
      !empresaId ||
      typeof empresaId !== 'string' ||
      empresaId.trim() === ''
    ) {
      throw new BadRequestException(
        'El encabezado X-Empresa-Id es obligatorio.',
      );
    }

    request.empresaId = empresaId.trim();
    return true;
  }
}
