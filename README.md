# GENVAL 360°

CRM & Audit Dashboard para la gestión de cobranzas a partir de archivos GENVAL (formato SICAR).

## Funcionalidades

- **Importación de cartera GENVAL** (lectura 100% en el navegador), lista de vendedores y lista de clientes.
- **Command Center**: KPIs, aging, morosidad y top deudores.
- **Info por Vendedor**: deudas, cuadros, barras y reportes dinámicos por vendedor, zona y marca (uno, varios o todos).
- **Asociaciones Cliente ↔ Vendedor**: quiénes vendieron a cada cliente, a quiénes vendió cada vendedor, con facturas y montos.
- **Administración**: CRUD de vendedores (asocia datos al código VEND del archivo) y clientes.
- **Reportes**: hojas de ruta y resúmenes exportables a PDF y CSV.

## Stack

- Vite + React + Tailwind CSS
- Recharts (visualizaciones)
- jsPDF (exportación de reportes)
- Supabase (opcional, para datos en vivo)

## Puesta en marcha

```bash
npm install
npm run dev
```

Importá tu archivo `GENVAL.TXT` desde el menú **Importación** (o el botón 📂 de la barra superior). Opcionalmente configurá `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en `.env` para datos en vivo.

## Scripts útiles

```bash
node scripts/parse-file.mjs infoBase/GENVAL.TXT      # validar el parseo de un archivo
node scripts/import-supabase.mjs infoBase/GENVAL.TXT # importar a Supabase
```
