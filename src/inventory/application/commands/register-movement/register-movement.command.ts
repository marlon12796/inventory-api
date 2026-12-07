import { TipoMovimiento } from '../../../../generated/prisma/enums.js';

export class RegisterMovementCommand {
  constructor(
    public readonly empresaId: string,
    public readonly almacenId: string,
    public readonly productoId: string,
    public readonly tipo: TipoMovimiento,
    public readonly cantidad: number,
    public readonly idempotencyKey?: string,
  ) {}
}
