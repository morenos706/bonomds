# Sistema de Bonos · Parroquia Madre del Salvador

Control del **Bono de la Solidaridad Parroquial**: venta de bonos, cuotas, recibos, sorteos, ganadores e informes.

## Qué hace

- **Inicio:** bonos vendidos, lo recaudado, lo que falta por recaudar, el próximo sorteo y un tablero con los 1.000 números (pagado / al día / atrasado / disponible).
- **Bonos:** registro del titular (nombre, cédula, teléfono, vendedor), búsqueda y filtros, edición, reporte de extravío y anulación.
- **Pagos:** registro rápido por número de bono, consulta por fechas y por medio de pago, y recibo imprimible.
- **Sorteos:** calendario editable (mensuales de $500.000, especial de $5.000.000 y mayor de $35.000.000). Al escribir las 3 últimas cifras de la Lotería de Medellín, el sistema dice si el número fue vendido y si **el bono estaba al día a la fecha del sorteo** (solo cuenta los pagos hechos hasta ese día). También registra la entrega del premio.
- **Informes:** totales por estado, por vendedor y por medio de pago, recaudo mensual, lista de atrasados con botón de WhatsApp para recordarles, exportación a Excel (CSV) y bitácora de movimientos.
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

## WhatsApp (API oficial de Meta)

El menú **WhatsApp** del sistema permite:
- ver quiénes **no jugarían el próximo sorteo** y mandarles un recordatorio con lo que les falta;
- enviar recordatorios **automáticos** todos los días a las 9:00 a. m., cuando falten N días para el sorteo, sin repetirle a la misma persona antes de X días;
- mandar una **confirmación automática** cada vez que se registra un pago;
- seguir el estado de cada mensaje (enviado, entregado, leído, fallido) y leer las **respuestas** de los feligreses.

### 1. Cuenta de Meta
1. Cree o use el **Portafolio comercial** de la parroquia en business.facebook.com. Para enviar a muchas personas Meta pide **verificar la empresa**, con el NIT y un documento.
2. En developers.facebook.com elija **Crear app → Otro → Negocios** y agréguele el producto **WhatsApp**.
3. Registre un número de celular **que no esté usando WhatsApp** en el teléfono; puede ser una línea nueva de la parroquia. Copie el **Identificador del número de teléfono** (*Phone number ID*).
4. Agregue un medio de pago en WhatsApp Manager. Meta cobra por cada mensaje de plantilla entregado; los de categoría *Utilidad* son económicos.

### 2. Token permanente
En business.facebook.com vaya a **Configuración del negocio → Usuarios del sistema**. Cree un usuario **Administrador**, asígnele la app y la cuenta de WhatsApp, y genere un token con los permisos `whatsapp_business_messaging` y `whatsapp_business_management`. Elija *Caducidad: nunca*.
> El token temporal de la pantalla “Primeros pasos” vence en 24 horas; no lo use en producción.

### 3. Crear las dos plantillas (WhatsApp Manager → Plantillas de mensajes)
Categoría **Utilidad**, idioma **Español** (código `es`). Use exactamente estos nombres, o cambie las variables `WHATSAPP_TEMPLATE_*`:

**`recordatorio_bono`** (5 variables):
```
Hola {{1}}, le saludamos de la Parroquia Madre del Salvador. 🙏
Su Bono de la Solidaridad N.º {{2}} tiene {{3}} cuota(s) pendiente(s) por un valor de {{4}}.
Recuerde que para participar en el sorteo del {{5}} debe estar al día.
Puede pagar en el despacho parroquial o por transferencia. ¡Gracias por su generosidad!
```
Ejemplos que pide Meta: `María`, `158`, `2`, `$30.000`, `26 feb 2027`.

**`pago_bono`** (4 variables):
```
Hola {{1}}, recibimos su aporte de {{2}} para el Bono de la Solidaridad N.º {{3}}.
Saldo pendiente: {{4}}.
¡Gracias por apoyar a la Parroquia Madre del Salvador! 🙏
```
Ejemplos: `María`, `$15.000`, `158`, `$105.000`.

Espere a que queden **Aprobadas**; suele tardar de minutos a unas horas.

### 4. Variables en Vercel (Settings → Environment Variables)
| Variable | Valor |
|---|---|
| `WHATSAPP_TOKEN` | El token permanente del paso 2 |
| `WHATSAPP_PHONE_NUMBER_ID` | El *Phone number ID* del paso 1 |
| `WHATSAPP_VERIFY_TOKEN` | Una palabra secreta que usted inventa (para el webhook) |
| `WHATSAPP_APP_SECRET` | App → Configuración → Básica → *Clave secreta de la app* |
| `CRON_SECRET` | Una clave larga cualquiera (activa el envío automático diario) |
| `WHATSAPP_TEMPLATE_LANG` | `es` (cámbielo solo si aprobó la plantilla en otro idioma) |

Después de agregarlas, haga **Redeploy**.

### 5. Webhook (estados de entrega y respuestas)
En la app de Meta vaya a **WhatsApp → Configuración → Webhook**:
- URL de devolución de llamada: `https://SU-SITIO.vercel.app/api/whatsapp/webhook`
- Token de verificación: el mismo `WHATSAPP_VERIFY_TOKEN`
- Suscríbase al campo **messages**.

### 6. Activar
En el sistema, abra **WhatsApp**, active el envío automático y elija cuántos días antes del sorteo empezar. Haga primero una prueba con su propio número: regístrese en un bono de prueba y use **Enviar recordatorio (API)** en la ficha del bono.

**Buenas prácticas:** escriba solo a personas que compraron bono y dieron su celular, porque así lo exige la política de Meta. Si alguien pide no recibir mensajes, bórrele el celular del bono. Si muchas personas bloquean o reportan el número, Meta lo limita.

**Errores comunes en el historial:**
- *131030*: en modo de prueba, el número no está en la lista de destinatarios permitidos.
- *132001*: la plantilla no existe o no está aprobada en ese idioma.
- *190*: el token venció.
- *131026*: el número no tiene WhatsApp.

## Para el año siguiente

La forma más sencilla es crear una base de datos nueva (en otra rama de Neon o en otro proyecto) y apuntar `DATABASE_URL` a ella. Antes, descargue los CSV desde **Informes** como archivo histórico.

## Desarrollo local

```bash
npm install
cp .env.example .env.local   # ponga su DATABASE_URL
npm run dev
```
