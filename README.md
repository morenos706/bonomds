# Sistema de Bonos · Parroquia Madre del Salvador

Control del **Bono de la Solidaridad Parroquial**: venta de bonos, cuotas, recibos, sorteos, ganadores e informes.

## Qué hace

- **Inicio:** bonos vendidos, lo recaudado, lo que falta por recaudar, el próximo sorteo y un tablero con los 1.000 números (pagado / al día / atrasado / disponible).
- **Bonos:** registro del titular (nombre, cédula, teléfono, vendedor), búsqueda y filtros, edición, reporte de extravío y anulación.
- **Pagos:** registro rápido por número de bono, consulta por fechas y por medio de pago, y recibo imprimible.
- **Sorteos:** calendario editable (mensuales de $500.000, especial de $5.000.000 y mayor de $35.000.000). Al escribir las 3 últimas cifras de la Lotería de Medellín, el sistema dice si el número fue vendido y si **el bono estaba al día a la fecha del sorteo** (solo cuenta los pagos hechos hasta ese día). También registra la entrega del premio.
- **Informes:** totales por estado, por vendedor y por medio de pago, recaudo mensual, lista de atrasados con botón de WhatsApp, exportación a Excel (CSV) y bitácora de movimientos.
- **WhatsApp:** cuatro mensajes editables (registro, gracias por el pago, recordatorio y atrasado) que se abren listos para enviar.
- **Usuarios:** el *Administrador* puede hacer todo. El *Operador* registra bonos y pagos, pero no puede anular pagos, registrar resultados ni cambiar la configuración.

## Despliegue en Vercel (unos 10 minutos)

1. **Suba el código a GitHub.** Cree un repositorio nuevo y suba esta carpeta. Desde la web de GitHub puede usar *Add file → Upload files*.
2. **Importe el proyecto en Vercel.** En vercel.com elija *Add New → Project*, seleccione el repositorio y pulse **Deploy**. Este primer despliegue va a mostrar un error de base de datos; es normal.
3. **Cree la base de datos.** En el proyecto abra *Storage → Create Database → Neon (Postgres)*, que es gratis, y conéctela al proyecto. Vercel crea sola la variable `DATABASE_URL` (o `POSTGRES_URL`); el sistema acepta cualquiera de las dos.
4. **Agregue la clave de sesión.** En *Settings → Environment Variables* cree `SESSION_SECRET` con un texto largo y secreto, por ejemplo 40 letras y números al azar.
5. **Vuelva a desplegar.** En *Deployments* abra el último despliegue y pulse **Redeploy**.
6. **Cree el administrador.** Abra la dirección del sitio. La primera vez el sistema pide crear la cuenta del administrador y crea solo todas las tablas.
7. **Configure el bono.** En **Configuración** escriba el NIT, la dirección, el teléfono y la cuenta bancaria, y revise el valor del bono y la cantidad de cuotas. Después, en **Sorteos**, ajuste las fechas y los premios del año.

> También sirve cualquier PostgreSQL (Supabase, Neon, Railway): basta con poner su cadena de conexión en `DATABASE_URL`.

## Reglas que aplica el sistema (editables)

- El bono cuesta $150.000 y se paga en 10 cuotas de $15.000 o de contado.
- Cada sorteo exige un número de cuotas pagadas: febrero 1, marzo 2… el especial de junio 5 y el mayor el bono pagado totalmente. Esto se cambia en *Sorteos → Editar*.
- Un bono queda **Atrasado** si a hoy tiene menos cuotas de las que exigía el último sorteo ya jugado.
- No se pueden registrar pagos que superen el valor del bono, ni pagos a bonos anulados.

## Mensajes por WhatsApp (envío manual)

El sistema arma el mensaje con los datos de cada bono y abre WhatsApp (en el celular o en WhatsApp Web) con el texto listo. Usted lo revisa y pulsa enviar. No necesita cuenta de Meta ni tiene costo.

Hay cuatro mensajes, y los textos se editan en **Configuración → Mensajes de WhatsApp**:
- **Bono registrado**: aparece al registrar un bono nuevo.
- **Gracias por su pago**: aparece después de cada pago, en la ficha del bono y en el recibo.
- **Recordatorio de pago**: en el menú **WhatsApp**, para quienes todavía no juegan el próximo sorteo.
- **Bono atrasado**: en el menú **WhatsApp → Bonos atrasados** y en **Informes**.

Los datos entre llaves (`{nombre}`, `{numero}`, `{saldo}`, `{fecha_sorteo}`…) se reemplazan solos. La lista completa está en el botón **Insertar dato** de cada plantilla.

## Instalar en el celular

El sistema funciona como una app (PWA):
- **Android (Chrome):** abra bonomds.vercel.app, entre y toque **Más → Instalar app en el celular**. Si no aparece el botón, use el menú ⋮ de Chrome y elija **Instalar aplicación** o **Agregar a pantalla principal**.
- **iPhone (Safari):** abra la página en **Safari**, toque **Compartir** ⬆️ y elija **Agregar a inicio**.

Queda un ícono con el logo de la parroquia. La app abre a pantalla completa y tiene un menú inferior: Inicio, Bonos, **Pago** (botón dorado), WhatsApp y Más. Necesita internet para funcionar; sin conexión muestra un aviso.

## Para el año siguiente

La forma más sencilla es crear una base de datos nueva (en otra rama de Neon o en otro proyecto) y apuntar `DATABASE_URL` a ella. Antes, descargue los CSV desde **Informes** como archivo histórico.

## Desarrollo local

```bash
npm install
cp .env.example .env.local   # ponga su DATABASE_URL
npm run dev
```
