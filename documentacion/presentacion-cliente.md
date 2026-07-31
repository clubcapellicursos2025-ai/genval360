# GENVAL 360° — Presentación al Cliente

---

## 1. ¿Qué es GENVAL 360°?

Es un **sistema de gestión de cobranzas y auditoría de cartera** creado a medida para reemplazar el trabajo manual sobre los archivos del sistema SICAR.

**Unifica en una sola plataforma web** la información de todas las marcas (Keynort, Wella, L'Oréal, Fullsto, Farmavi y SOW), convierte los archivos planos en un **tablero de control interactivo** y le da a la empresa la posibilidad de **ver la deuda, medirla, priorizarla y salir a cobrarla**.

Está pensado para responder una pregunta simple pero crítica: **¿cuánto nos deben, a quién, por qué vendedor, y qué antigüedad tiene esa deuda?**

---

## 2. Tecnología utilizada

| Componente | Tecnología |
|------------|-----------|
| Interfaz (Frontend) | React + Vite + Tailwind CSS |
| Base de datos | PostgreSQL / Supabase (tablas `genval_*`) |
| Informes PDF | Generación automática desde el navegador |
| Reportes | CSV y PDF exportables |
| Despliegue | Netlify (en la nube) |
| Código fuente | Repositorio GitHub privado |

---

## 3. Cómo funciona

### 3.1 La carga del archivo

- La empresa sube el archivo **GENVAL.TXT** (el que se descarga del sistema SICAR) tantas veces como quiera y **cuando quiera** (hoy, en 2 días, en 10 días…).
- El sistema **lee el archivo automáticamente**, detecta su formato, normaliza los datos y los integra a la base.

### 3.2 Inteligencia de carga (sin duplicados)

- Si se carga el mismo archivo varias veces, **no se duplica información**.
- El sistema compara factura por factura (por número de comprobante, cliente y fecha) y decide:
  - **Factura nueva** → la agrega.
  - **Factura con cambios** (un pago parcial, una cancelación, una nueva mora) → la actualiza.
  - **Factura sin cambios** → la deja igual.
- Si un archivo posterior trae **pagos parciales o cancelaciones**, el sistema lo refleja automáticamente, sin necesidad de borrar nada.

### 3.3 Limpieza total (con clave)

- Existe un botón de **"Limpiar base de datos"** protegido con una **clave de administración**.
- Permite dejar la plataforma **desde cero** (vacía y lista para volver a cargar) de forma controlada y segura.

---

## 4. Funcionalidades principales

### 4.1 Command Center (Centro de Mando)

Vista principal con los KPIs de toda la cartera:

- **Total emitido** vs. **total cobrado** y porcentaje de cobro real.
- **Deuda vencida** (total) y **promedio de días de mora**.
- **Aging (antigüedad de la deuda)** en dos dimensiones:
  - Desde el **vencimiento** de la factura.
  - Desde la **fecha de la venta/emisión**.
- Rangos de antigüedad: Al día, 1–30, 31–60, 61–90, 91–120, 120–150 y +150 días.
- **Top 10 deudores** clickeables que llevan directo al perfil del cliente.

### 4.2 Auditoría de Clientes 360°

Perfil completo por cliente:

- Datos del cliente (nombre, CUIT, localidad, domicilio, vendedor).
- **Dos antigüedades de mora** (desde venta y desde vencimiento) lado a lado.
- **Porcentaje cobrado** por comprobante.
- Estado de cada factura: **impaga, pago parcial, pagada o cuenta acreedora**.
- Detalle de comprobantes: emisión, vencimiento, días sin pago, pagado, saldo, recargos, último pago.

### 4.3 Rankings de Riesgo

- **Top 100 deudores** por deuda.
- Cuentas **acreedoras** (saldo a favor) identificadas por separado.
- Cada fila lleva al perfil 360° del cliente.

### 4.4 Info por Vendedor

- Deuda agrupada **por vendedor**.
- Antigüedad desde la venta y último pago por cliente.
- **Exportación a CSV** para trabajar en Excel.

### 4.5 Centro de Reportes

Seis informes operativos con exportación a **PDF y CSV**:

1. **Plan de Cobranza por Vendedor** — prioriza a quién llamar primero (por mora + saldo + % cobrado + días sin pago).
2. **Aging 360°** — la cartera completa ordenada por antigüedad en ambas dimensiones.
3. **Comportamiento de Pago** — qué se emitió, qué se cobró y qué porcentaje por cuenta.
4. **Vencida vs. Por Vencer** — separación clara entre lo vencido y lo que aún no vence.
5. **Hoja de Ruta** — lista de clientes para la visita/cobro en terreno.
6. **Resumen Ejecutivo** — los números centrales de la cartera en una página.

### 4.6 Gestión de Cobranzas

- Registro de **llamadas, visitas, promesas de pago y pagos parciales**.
- Seguimiento de compromisos y su estado (pendiente, cumplida, vencida).
- Planes de acción y listas de tareas por vendedor.

### 4.7 Analytics y Geolocalización

- Endeudamiento por **localidades** (mapas y cuadros).
- Riesgo segmentado por zona geográfica.

### 4.8 Administración

- **Importación** del archivo GENVAL + listas de vendedores y clientes (con plantillas descargables).
- **Alta, baja y modificación** de vendedores y clientes.
- Sincronización automática de códigos desde el GENVAL.

---

## 5. Información real ya cargada (verificada)

El sistema ya fue probado con la **cartera real** del archivo GENVAL:

- **1.100 comprobantes** procesados.
- **460 clientes** identificados.
- **17 vendedores** reconocidos.
- **Total bruto de la cartera:** $278.583.150.
- **Deuda vencida:** $192.851.790 (promedio de mora: 51 días).
- **Porcentaje cobrado real:** 27,7%.
- Detección automática de **facturas con recargos** que el formato original ocultaba (y que rompían las cargas previas).

---

## 6. Base de datos

- Base **PostgreSQL/Supabase** con tablas relacionales, todas con el prefijo `genval_`:
  - `genval_brands` (marcas)
  - `genval_localidades` (localidades)
  - `genval_vendedores` (vendedores)
  - `genval_clientes` (clientes)
  - `genval_comprobantes` (facturas)
  - `genval_cobranzas_acciones` (gestiones de cobro)
- **Vistas de inteligencia** precargadas: aging global, deuda por marca y efectividad por vendedor.
- **Restricciones de unicidad** que impiden duplicar facturas a nivel de base de datos.
- **Seguridad por filas** (RLS) con políticas de lectura/escritura según el rol.

---

## 7. Beneficios para la empresa

1. **Dejar de mirar archivos planos** → ver la cartera en pantalla, ordenada y filtrable.
2. **Saber cuánto le deben** con números reales y verificados al momento.
3. **Saber a quién ir a cobrar**: el Plan de Cobranza prioriza los clientes por urgencia.
4. **Dirigir a los vendedores** con información por VEND y hojas de ruta listas para imprimir.
5. **Medir la gestión**: % cobrado por cliente, por vendedor y por marca.
6. **Actualizar cuando quieran**: la carga se puede repetir cuantas veces sea necesario, sin duplicar ni perder información.
7. **Automatizar el papel**: reportes en PDF y CSV en un clic.

---

## 8. Estado del proyecto

- ✅ Parser del archivo GENVAL real (formato SICAR) funcionando.
- ✅ Tablero de KPIs y aging (dos dimensiones de mora).
- ✅ Perfiles de clientes 360°.
- ✅ Rankings de riesgo.
- ✅ Centro de Reportes con 6 informes y exportación PDF/CSV.
- ✅ Importación inteligente (sin duplicados).
- ✅ Botón de reinicio total con clave.
- ✅ Base de datos diseñada y lista (script de creación incluido).
- ✅ Importador a la base de datos con detección de cambios.
- ⏳ **Pendiente de ejecutar en el entorno del cliente:** creación de la base (script SQL provisto) y carga del primer archivo GENVAL.

---

## 9. Próximos pasos

1. **Crear la base de datos** en Supabase (el script se entrega listo).
2. **Conectar las credenciales** (URL + clave) al proyecto.
3. **Cargar el primer archivo GENVAL** real.
4. **Capacitación breve** de uso del sistema (30–45 min).
5. **Ajustes finos** según el uso diario de la empresa.
