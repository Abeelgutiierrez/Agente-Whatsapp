# Clínica Armonía

> ⚠️ Este proyecto es una demostración comercial. No es una aplicación preparada para producción ni debe utilizarse para gestionar datos médicos o personales reales.

Piloto comercial de reservas para una clínica ficticia. Interfaz en español y base SQLite. Cada visitante de `/demo` tiene su propia demo aislada (cookie `demo_sid`, 24 h): nadie ve las reservas de otro. Los mensajes y recordatorios son simulados; no se necesitan cuentas externas.

La demo muestra cómo reducir las llamadas para reservar y dar a recepción una visión clara de su día. El cliente elige servicio, fecha y hora, recibe confirmación inmediata, descarga su calendario y gestiona cambios o cancelaciones. El negocio crea y modifica citas, registra asistencia, consulta clientes, prepara mensajes, interpreta indicadores y exporta datos filtrados.

**Estado:** piloto implementado y validado localmente. **Versión preparada:** `v0.1.0-demo`. **Publicación en GitHub:** pendiente de instalar y autenticar GitHub CLI. Está preparado para la pre-release privada `clinica-armonia-demo`; no hay una versión publicada todavía.

## Capturas representativas

Capturas de la demo con datos ficticios; las fechas concretas dependen de cuándo se generaron las semillas.

Al entrar en `/demo`, el visitante escribe el nombre de su negocio y elige el sector (clínica, taller, peluquería/estética u otro), o usa el negocio de prueba. La demo se monta con ese nombre y con servicios y precios de su sector (`src/domain/sectors.ts`). Las landings de sector abren la demo con el sector ya elegido (`/demo?sector=taller`). Con `?vista=` en la URL se entra directamente.

![Pantalla inicial de la demo](docs/screenshots/demo-inicio.png)

![Vista doble: el cliente reserva por WhatsApp y la cita llega al panel](docs/screenshots/vista-doble.png)

![Hoy: el agente trabajando, lo que necesita atención y la línea del día](docs/screenshots/hoy.png)

![Conversaciones del agente con su transcripción](docs/screenshots/conversaciones.png)

![Agenda: clic en un hueco para crear, arrastrar para mover](docs/screenshots/agenda.png)

![Clientes por segmentos y reactivación](docs/screenshots/clientes.png)

| WhatsApp simulado en el móvil                                 | Reserva hecha: aviso de lo que le llega al negocio                 |
| ------------------------------------------------------------- | ------------------------------------------------------------------ |
| ![Mensaje de bienvenida](docs/screenshots/whatsapp-movil.png) | ![Hoja inferior tras reservar](docs/screenshots/reserva-movil.png) |

![Informes: impacto del agente, tendencia, mapa de calor y recomendaciones](docs/screenshots/informes.png)

## Tecnologías y funciones incluidas

Next.js, React y TypeScript; Tailwind CSS y Radix Dialog; SQLite con `better-sqlite3`; Zod; `date-fns` y zona Europe/Madrid. Vitest, Playwright y axe-core verifican las reglas y los recorridos. Las versiones exactas quedan en `package-lock.json`.

- Reserva online y manual, disponibilidad calculada, confirmación inmediata y localizador.
- Agenda de día/semana, filtros, estados, notas e historial de cambios.
- Clientes con búsqueda, historial, preferencias de contacto y etiquetas explicables.
- Indicadores del periodo, comparación anterior y recomendaciones deterministas.
- Configuración de marca, servicios, equipo, horarios, bloqueos, antelación, márgenes y mensajes.
- CSV para Excel y copia de tablas con filtros y exclusión de notas.
- Persistencia local, semillas reproducibles, restablecimiento protegido y adaptación móvil/tablet/escritorio.

## Arrancar

Requisitos: Node.js 24 (24.13.1 verificado) y npm. Desde esta carpeta:

```powershell
npm ci
npm run dev
```

Abre http://localhost:3000 para ver la landing con el vídeo de ANAX; el botón **Probar la demo** lleva a http://localhost:3000/demo, donde se elige vista cliente o vista negocio (también directas con `/demo?vista=cliente` y `/demo?vista=negocio`). La primera ejecución crea `data/armonia.db` con datos de ejemplo. Recargar la página o reiniciar el servidor conserva los cambios. Internet solo se necesita para instalar las dependencias y, opcionalmente, los navegadores de pruebas. Los recursos de la aplicación son locales.

Para presentar una versión compilada:

```powershell
npm run build
npm start
```

Detén el servidor con Ctrl+C. Usa un solo servidor por archivo de base de datos.

## Web comercial (landing)

- Textos y datos de ANAX: **`src/config/site.ts`**. Todo lo pendiente va entre `[CORCHETES]` (precio, teléfonos, WhatsApp, equipo, cifras, respuestas de la FAQ). `SHOW_PRICE = false` oculta la línea de precio.
- Copy por sector: **`src/config/sectors.ts`**. Rutas: `/` (genérica), `/clinicas`, `/talleres`, `/peluquerias`.
- Nuevo sector: añade una entrada en `SECTORS` y copia `src/app/clinicas/page.tsx` a `src/app/<slug>/page.tsx` cambiando la clave.
- Fotos del equipo: `public/team/alejandro.jpg` y `public/team/socio.jpg` (si no existen se muestran las iniciales).
- Analítica: cada CTA lleva `data-cta="<id>"` y llama a `trackEvent(id)` en `src/lib/track.ts` (ahora no hace nada).

## Diagnóstico para anuncios (`/diagnostico`)

Página oculta (no enlazada y con `noindex`) para el tráfico de Instagram:

1. Cinco pantallas de un toque: tipo de negocio, WhatsApp al día, cuántos llegan con el negocio cerrado u ocupado, ausencias a la semana y nombre.
2. Diagnóstico con lo que el negocio podría estar perdiendo al mes y las horas que pasa contestando WhatsApp.
3. Historia automática de 8 pasos con sus números (tocar a la derecha avanza, a la izquierda vuelve, mantener pulsado pausa), botón fijo «Lo quiero» y una tarjeta en el paso 5.
4. Cierre «¿Recuperamos esos X € al mes…?» con «Llamadme» (nombre, teléfono y cuándo llamar) o WhatsApp. «Pruébalo tú» abre la demo completa con su negocio.

- Estimación prudente (`src/domain/diagnosis.ts`): mensajes al día × parte que llega cerrado u ocupado × 20 % que se va a otro sitio × 22 días, más ausencias × 4 semanas × 50 % que evita un recordatorio; cada cita al precio del servicio habitual del sector. Se redondea a la baja a 50 €.
- El progreso se guarda en el navegador (7 días): si recarga, sigue en la misma pregunta, en el mismo paso de la historia o con el formulario a medias. «Empezar el diagnóstico de nuevo» lo borra.
- El contacto llega por correo (Resend) con las respuestas y la estimación; si pide «Ahora mismo», el asunto empieza por «LLAMAR AHORA». Si el envío falla, ofrece mandar los mismos datos por WhatsApp. Los enlaces de WhatsApp abren en la misma pestaña para que funcionen en el navegador de Instagram.
- Quien entra en `/`, `/clinicas`, `/talleres` o `/peluquerias` desde Instagram (navegador de la app, `utm_source=instagram`/`ig` o enlace desde instagram.com) va aquí; con `?web=1` se ve la portada. La antigua `/demo-interactiva` redirige aquí. Lo hace `src/proxy.ts`.
- Código: `src/components/story-demo.tsx` y `src/app/story.css`.

## Demo directa para anuncios (`/diagnostico-v2`)

Versión 2, pensada como continuación exacta del reel: la entrada es la misma pantalla con la que acaba el vídeo («Pruébalo con el nombre de tu negocio», el campo del nombre y «Crear mi demo»), sin preguntas antes. Después, una historia de 6 pasos con las ideas del reel (contesta de noche, reserva, si te necesita te avisa, en tu panel ves el dinero) y el formulario, con la oferta y «Te llamamos nosotros, Alejandro y Abel». Desde la entrada también se puede ir directo a «Prefiero que me llaméis». Guarda el progreso aparte de la v1 y envía sus pasos como `diagnostico-v2:…`. Oculta y sin indexar; la redirección de Instagram sigue yendo a `/diagnostico`, así que para probarla hay que poner `/diagnostico-v2` como enlace del anuncio.

## Panel de métricas (`/metricas`)

Panel privado con el embudo de `/diagnostico`: visitas, cuántos pasan cada pregunta, quién ve su diagnóstico, quién llega al formulario y quién deja su teléfono, el paso donde más gente se va, visitas por día, campañas (`utm_campaign`), respuestas del diagnóstico, pérdida media estimada y acciones (tarjeta del paso 5, «Lo quiero», WhatsApp, fallos de envío…). Tiene un selector de versión (v1 `/diagnostico` o v2 `/diagnostico-v2`), cada una con su embudo, y una comparativa de las dos en el mismo periodo. Se filtra por hoy o un día concreto (con las visitas por hora), por 7, 30 o 90 días o todo, y por campaña.

- Acceso con la contraseña de `METRICS_PASSWORD` (sin ella, el panel pide configurarla). 10 intentos cada 15 minutos por IP; la sesión dura 30 días y caduca si cambia la contraseña.
- Los pasos se registran en `/api/funnel` desde `src/lib/track.ts`: un identificador aleatorio por navegador, sin nombres, teléfonos ni IP. Se guardan 400 días en `metrics.db`, junto a la base de la demo (`/app/data`, el volumen de Easypanel).
- Código: `src/app/metricas/`, `src/domain/funnel.ts` (cálculo) y `src/server/metrics.ts` (almacén).

## Variables de entorno

| Variable                    | Para qué sirve                                                                                                                                           | Por defecto                         |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `RESEND_API_KEY`            | Clave de Resend para enviar por correo los contactos del formulario (igual que ANAX Firma).                                                              | —                                   |
| `RESEND_FROM`               | Remitente verificado en Resend, p. ej. `ANAX <hola@tudominio.com>`. Sin él se usa `onboarding@resend.dev` (solo envía al correo de la cuenta de Resend). | —                                   |
| `LEAD_EMAIL_TO`             | Correo que recibe los contactos.                                                                                                                         | `anax.ai.tech@gmail.com`            |
| `METRICS_PASSWORD`          | Contraseña del panel `/metricas`.                                                                                                                        | —                                   |
| `METRICS_DB_PATH`           | Archivo SQLite de las métricas del diagnóstico.                                                                                                          | `metrics.db` junto a `DEMO_DB_PATH` |
| `LEAD_WEBHOOK_URL`          | Webhook (p. ej. n8n) que recibe también los contactos. Sin correo ni webhook, el formulario responde con un aviso (503).                                 | —                                   |
| `DEMO_DB_PATH`              | Archivo SQLite con las sesiones de la demo.                                                                                                              | `data/armonia.db`                   |
| `DEMO_SESSION_TTL_HOURS`    | Horas sin actividad tras las que se borra una sesión de demo.                                                                                            | `24`                                |
| `DEMO_MAX_BOOKINGS`         | Reservas nuevas máximas por sesión.                                                                                                                      | `30`                                |
| `DEMO_SESSIONS_PER_IP_HOUR` | Sesiones de demo nuevas por IP y hora.                                                                                                                   | `20`                                |

Cada contacto llega por correo a `anax.ai.tech@gmail.com` (asunto «Nuevo contacto: negocio (tipo)», con todos los datos y un botón para escribirle por WhatsApp). El webhook, si está configurado, recibe un JSON con `name`, `business`, `type`, `phone`, `message`, `origin` (de qué botón viene: `header`, `oferta`, `contacto`, `demo-final`…), `page`, `privacyAccepted` y `receivedAt`. Los contactos no se guardan en la base de la demo. Si el webhook no está configurado o falla, el formulario ofrece enviar los mismos datos por WhatsApp. El resto de botones de contacto de la web y de la demo abren WhatsApp directamente (número en `WHATSAPP_NUMBER`, `src/config/site.ts`).

## Publicar en Easypanel

El repositorio incluye un `Dockerfile` listo para Easypanel.

1. En Easypanel, crea un proyecto y dentro un servicio **App**.
2. En **Source**, elige **GitHub**, este repositorio y la rama a desplegar.
3. En **Build**, selecciona **Dockerfile** (ruta `Dockerfile`).
4. En **Mounts**, añade un **Volume** con _mount path_ `/app/data` para que las citas no se pierdan en cada despliegue.
5. En **Domains**, deja o añade un dominio apuntando al puerto **3000**.
6. Pulsa **Deploy**. La landing queda en `/` y el panel en `/demo`.

Variables opcionales: `PORT` (por defecto 3000) y `DEMO_DB_PATH` (por defecto `/app/data/armonia.db`). La base se crea sola con datos ficticios en el primer arranque.

## Restablecer los datos ficticios

Abre **Solo negocio → Configuración → Restablecer demo**, escribe `RESTABLECER` y confirma. Solo afecta a tu propia demo (tu sesión), no a la de otros visitantes. Se recuperan la marca, los servicios, clientes y citas iniciales; se eliminan los cambios de la demostración y se fija una nueva fecha interna. No se publica ni se incluye una base SQLite inicial: se genera automáticamente.

## Móvil y ordenador

1. Conecta ambos a la misma wifi.
2. En Windows, ejecuta `ipconfig` y localiza la dirección IPv4 del adaptador wifi.
3. En el móvil, abre `http://DIRECCION-IP:3000/?vista=cliente`.
4. Mantén el panel abierto en el ordenador. Se actualiza cada tres segundos cuando la pestaña está visible.

El servidor escucha en la red local. Si no conecta, revisa que Windows permita Node en la red privada, que la wifi no tenga aislamiento de clientes y que no estés usando una red de invitados. No publiques este servidor en Internet: el piloto no incluye autenticación de producción.

## Recorrido comercial · 5–7 minutos

| Paso     | Qué enseñar                                                            | Beneficio que verbalizar                                                                  |
| -------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| 1 · 45 s | Vista cliente, mensaje de WhatsApp                                     | «Tu cliente reserva cuando le viene bien, sin interrumpir una sesión.»                    |
| 2 · 60 s | Fisioterapia, primer día y primera hora, datos ficticios, confirmación | «Ve precio, duración y profesional antes de confirmar. No tiene que esperar una llamada.» |
| 3 · 45 s | Vista negocio, nueva reserva en Hoy                                    | «Lo que reserva el cliente aparece directamente en la agenda.»                            |
| 4 · 60 s | Ficha de cita, cambio de fecha e historial                             | «Recepción puede resolver cambios en el momento, conservando el contexto.»                |
| 5 · 45 s | Ficha de cliente recurrente                                            | «Sabes cuándo vino y qué prefiere, sin convertir la agenda en una historia clínica.»      |
| 6 · 60 s | Cómo va el negocio y una conclusión                                    | «Los datos te señalan dónde quedan huecos y te llevan a una acción concreta.»             |
| 7 · 30 s | Exportación filtrada                                                   | «Si trabajas con Excel, puedes seguir haciéndolo con la misma información.»               |

Usa un nombre inventado y el teléfono `000 987 654`. Los contactos semilla usan números ficticios y correos `example.invalid`. Los botones de contacto preparan simulaciones; nunca llaman ni envían mensajes a los contactos de ejemplo.

## Reglas de la demostración

- El reloj se fija a las 10:00 de un día laborable al inicializar o restablecer. Está visible en todas las pantallas. Es deliberadamente fijo para poder repetir la presentación; «Hoy», antelación y estadísticas utilizan ese reloj, no la hora del móvil.
- Servicios, precios, profesionales, horarios, márgenes y mensajes se centralizan en `src/domain/defaults.ts` y se pueden editar desde Configuración.
- La disponibilidad se calcula en el servidor. Confirmar y reprogramar vuelven a comprobarla dentro de una transacción inmediata.
- Una hora puede seguir disponible si otro profesional compatible está libre. El primer hueco de Fisioterapia del día demo tiene una sola plaza para mostrar cómo desaparece tras reservarlo.
- La confirmación del cliente es inmediata. Pendientes y confirmadas ocupan agenda; cancelar libera la plaza. Atendidas y no presentadas conservan su intervalo histórico.
- Antelación inicial: una hora y hasta 60 días. Separación: diez minutos después de la sesión, dentro del horario. El cliente puede cambiar/cancelar hasta 24 h antes; recepción puede gestionar citas próximas.
- La duración, el precio y el margen de las citas existentes se conservan al editar el catálogo. Cambiar de servicio actualiza esas condiciones; cambiar solo de fecha las conserva.
- Los teléfonos se normalizan. Una coincidencia de nombre y teléfono reutiliza la ficha; compartir teléfono con otra persona no sobreescribe sus datos.
- No hay pagos ni envíos automáticos. Los archivos de calendario `.ics` son descargas locales, sin sincronización.

## Estructura

- `src/components`: interfaces de cliente y negocio. El panel está en `src/components/business/` (`index.tsx` con la estructura y los diálogos; `today`, `conversations`, `agenda`, `clients`, `insights`, `details` y `shared`).
- `src/domain/conversations.ts`: conversaciones del agente (transcripción, escaladas, respuestas del negocio), lista de espera y envíos simulados.
- `src/domain/insights.ts`: `agentImpact` (conversaciones, reservas, €, % fuera de horario, llamadas y minutos ahorrados, con variación), segmentos de clientes, tendencia, mapa de calor, desglose por profesional y recomendaciones con acción.
- `src/domain/seed.ts`: datos de ejemplo con historia (18 semanas al alza, el agente pasa de ≈ 20 % a ≈ 60 % de las reservas, ≈ 38 % fuera de horario, clientes en riesgo, una escalada hoy y lista de espera). Admite sector (`createSeed(fecha, sector, nombre)`).
- `src/config/demo.ts`: `MINUTES_PER_CALL` (minutos de recepción que ahorra cada conversación resuelta por el agente; 4 por defecto).
- `src/domain`: modelo, reglas, semillas, cálculos y presentación de datos.
- `src/server`: SQLite y migración inicial versionada.
- `src/app/api`: API local con validación y respuestas públicas sin notas internas.
- `tests` y `e2e`: pruebas de reglas y recorridos.

La base usa claves externas e índices de agenda. Cada cambio guarda solo las filas modificadas. El historial se escribe en la misma transacción que la reserva. Las operaciones repetidas tienen clave de idempotencia y las ediciones comprueban la versión de la cita.

## Verificación

```powershell
npm test
npm run typecheck
npm run lint
npx playwright install chromium
npm run test:e2e
npm run build
```

Las pruebas de navegador utilizan el puerto 3100 y `data/e2e.db`, separado de tu demo habitual. Las capturas y trazas de fallos quedan en `test-results`. No ejecutes simultáneamente dos pruebas de navegador sobre esa base.

Validación realizada: **18 pruebas de reglas e integración y 7 pruebas de navegador aprobadas**, además de TypeScript, lint y compilación de producción. Se ha reconstruido desde una copia que contenía únicamente código y configuración, instalando las dependencias con `npm ci`. Se han revisado vistas de 390, 820 y 1440 píxeles y accesibilidad automática con axe-core. Esto no sustituye comprobar el móvil y la wifi concretos de la presentación.

El progreso por fases se mantiene en `TASKS.md`. El piloto excluye historia clínica, facturación fiscal, pagos, permisos complejos, múltiples empresas e integraciones reales.

## Simulaciones y limitaciones

WhatsApp, recordatorios y comunicaciones son **simulados**: no se envían mensajes, correos ni campañas. No existe autenticación ni aislamiento multiempresa de producción. El calendario es una descarga `.ics`, no una sincronización. La fecha interna es fija, el servidor debe estar encendido y los ingresos no representan contabilidad.

Consulta [DEMO_LIMITATIONS.md](DEMO_LIMITATIONS.md) para las limitaciones y el trabajo necesario antes de ofrecer un servicio real. Quedan fuera de alcance pagos, facturación fiscal, historia clínica, chatbot, IA externa, aplicación móvil nativa y sincronizaciones con WhatsApp, Google u Outlook.

## Capturas y mantenimiento

`npm run screenshots` genera las imágenes de documentación usando la compilación local, el puerto 3101 y una base separada `data/screenshots.db`. Ejecuta antes `npm run build`. `npm run format` aplica el formato del código.

Los archivos de bases de datos, dependencias, compilaciones, credenciales, logs y resultados temporales de pruebas están excluidos de Git. Solo se incluyen las capturas seleccionadas de `docs/screenshots`.
