import { TipoMovimiento } from '@prisma/client';

export interface RegisterMovementResponse {
  id: string;
  almacenId: string;
  productoId: string;
  tipo: TipoMovimiento;
  cantidad: number;
  stockResultante: number;
  createdAt: string;
}
