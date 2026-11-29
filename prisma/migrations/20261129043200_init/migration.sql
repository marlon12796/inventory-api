-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "TipoMovimiento" AS ENUM ('INGRESO', 'VENTA');

-- CreateEnum
CREATE TYPE "IdempotencyStatus" AS ENUM ('PROCESSING', 'COMPLETED', 'INDETERMINATE');

-- CreateTable
CREATE TABLE "companies" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warehouses" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "warehouses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_warehouse_stocks" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "almacenId" TEXT NOT NULL,
    "productoId" TEXT NOT NULL,
    "stockActual" INTEGER NOT NULL DEFAULT 0,
    "stockTransito" INTEGER NOT NULL DEFAULT 0,
    "plazoEntregaDias" INTEGER NOT NULL DEFAULT 7,
    "stockSeguridad" INTEGER NOT NULL DEFAULT 20,
    "loteCompra" INTEGER NOT NULL DEFAULT 24,
    "diasCobertura" INTEGER NOT NULL DEFAULT 14,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "product_warehouse_stocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movements" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "almacenId" TEXT NOT NULL,
    "productoId" TEXT NOT NULL,
    "tipo" "TipoMovimiento" NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "stockResultante" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "idempotency_records" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "requestHash" TEXT,
    "status" "IdempotencyStatus" NOT NULL DEFAULT 'PROCESSING',
    "statusCode" INTEGER,
    "responseBody" JSONB,
    "error" TEXT,
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "idempotency_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "warehouses_empresaId_id_key" ON "warehouses"("empresaId", "id");
CREATE UNIQUE INDEX "products_empresaId_id_key" ON "products"("empresaId", "id");
CREATE INDEX "product_warehouse_stocks_empresaId_almacenId_idx" ON "product_warehouse_stocks"("empresaId", "almacenId");
CREATE UNIQUE INDEX "product_warehouse_stocks_empresaId_almacenId_productoId_key" ON "product_warehouse_stocks"("empresaId", "almacenId", "productoId");
CREATE INDEX "movements_empresaId_almacenId_productoId_createdAt_idx" ON "movements"("empresaId", "almacenId", "productoId", "createdAt");
CREATE INDEX "idempotency_records_expiresAt_idx" ON "idempotency_records"("expiresAt");
CREATE INDEX "idempotency_records_status_idx" ON "idempotency_records"("status");
CREATE UNIQUE INDEX "idempotency_records_empresaId_operation_key_key" ON "idempotency_records"("empresaId", "operation", "key");

-- AddForeignKey
ALTER TABLE "warehouses" ADD CONSTRAINT "warehouses_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "products" ADD CONSTRAINT "products_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_warehouse_stocks" ADD CONSTRAINT "product_warehouse_stocks_empresaId_almacenId_fkey" FOREIGN KEY ("empresaId", "almacenId") REFERENCES "warehouses"("empresaId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_warehouse_stocks" ADD CONSTRAINT "product_warehouse_stocks_empresaId_productoId_fkey" FOREIGN KEY ("empresaId", "productoId") REFERENCES "products"("empresaId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
