# Capacidad: Consultas de Stock y Sugerencias (Stock & Replenishment Queries)

## 1. Consulta de Stock Actual y en Tránsito
### Endpoint
`GET /stock?almacenId=alm-001&productoId=prod-001`
*(Los query params son opcionales para permitir filtrar por almacén y/o producto, o consultar todo el stock de la empresa)*.

### Cabecera Obligatoria
`X-Empresa-Id: empresa-alpha`

### Respuesta Esperada (HTTP 200)
```json
[
  {
    "almacenId": "alm-001",
    "productoId": "prod-001",
    "nombreProducto": "Filtro de Aceite",
    "stockActual": 50,
    "stockTransito": 20,
    "posicion": 70
  }
]
```

---

## 2. Consulta de Sugerencias de Reposición
### Endpoint
`GET /sugerencias-reposicion?almacenId=alm-001&fechaCorte=2026-11-26T23:59:59Z`

### Parámetros
- `almacenId` (Obligatorio): Identificador del almacén a evaluar.
- `fechaCorte` (Opcional): Fecha ISO-8601 límite para la ventana de cálculo de demanda a 30 días. Por defecto: Fecha actual.

### Cabecera Obligatoria
`X-Empresa-Id: empresa-alpha`

### Respuesta Esperada (HTTP 200)
```json
{
  "almacenId": "alm-001",
  "fechaCorte": "2026-11-26T23:59:59.000Z",
  "diasCobertura": 14,
  "sugerencias": [
    {
      "productoId": "prod-001",
      "nombreProducto": "Filtro de Aceite",
      "demandaDiaria": 10,
      "unidadesVendidas30Dias": 300,
      "plazoEntregaDias": 7,
      "stockSeguridad": 20,
      "stockActual": 50,
      "stockTransito": 20,
      "posicion": 70,
      "puntoReorden": 90,
      "evaluaReponer": true,
      "cantidadBruta": 160,
      "loteCompra": 24,
      "cantidadSugerida": 168,
      "justificacion": "Posición (70) <= Punto de reorden (90). Se sugiere reponer 168 unidades (7 lotes de 24) para cubrir 14 días de demanda futura con stock de seguridad."
    }
  ]
}
```
