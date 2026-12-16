# Análisis Comparativo Profesional: `api-irrigation-old` vs `api-irrigation-new`

> **Fecha de análisis:** 24 de Marzo, 2026  
> **Metodología:** Revisión exhaustiva archivo por archivo, función por función de los dos proyectos NestJS ubicados en `d:\00 CURSO SOBRE IOT 2025\Backend\Comparacion`  
> **Autor del análisis:** IOTHost.org

---

## 📋 Resumen Ejecutivo de la Aplicación

Ambos proyectos implementan una **API RESTful para un Sistema de Riego Inteligente IoT** construida con el framework **NestJS (Node.js / TypeScript)**. La API gestiona dispositivos ESP32 conectados a través de un broker MQTT (EMQX), administra usuarios multi-tenant con control de acceso basado en roles (RBAC) (Control de Acceso Basado en Roles), y expone datos de telemetría en tiempo real hacia un frontend Vue.js.

**Arquitectura de ambos proyectos:**
- **Backend:** NestJS + TypeORM + PostgreSQL
- **Protocolo IoT:** MQTT (EMQX broker) + HTTP Webhooks desde EMQX Rules Engine
- **Tiempo real:** WebSockets (Socket.io)
- **Autenticación:** JWT (JSON Web Tokens)
- **Despliegue:** Docker + Nginx reverse proxy

---

## 🚀 Resumen de Mejoras `NEW` sobre `OLD`

A continuación se presenta un resumen ejecutivo de las **15 áreas de mejora principales** implementadas en la versión nueva tras el análisis profundo de funcionalidad core:

| # | Área | OLD | NEW |
|---|------|-----|-----|
| 1 | **Autenticación** | Solo login básico (JWT) | Login + Verificación de Email + 2FA + Recuperación de Contraseña |
| 2 | **Seguridad de Capa HTTP** | Vulnerable (sin cabeceras) | Hardening con **Helmet** (CSP, HSTS, No-Sniff, etc.) |
| 3 | **Control de Tráfico** | Sin límites (vulnerable a DoS) | **Rate Limiting** global con `@nestjs/throttler` |
| 4 | **Transporte Seguro** | Solo HTTP | Soporte Dual: **HTTP + HTTPS** (Certs nativos) |
| 5 | **Resiliencia IoT** | Fallo crítico si DB está offline | **Resilience Pattern** (60s Retry Loop para Config) |
| 6 | **Enrutamiento IoT** | Basado en tópicos (Frágil) | **Smart Payload Router** (Agnóstico a tópicos) |
| 7 | **Telemetría/Mensajes** | Solo webhook (sin BD) | Persistencia JSONB + Analytics + ApexCharts |
| 8 | **Sincronización Cloud** | Inexistente | System Cloud Sync (Push/Pull/Restart/Restore) |
| 9 | **Seguridad de Tokens** | Tokens estáticos de reset | **Token Rotation** (One-time links para password reset) |
| 10 | **Eliminación en Cascada** | Inexistente | Limpieza profunda: User ⮕ Devices ⮕ Tasks ⮕ Telemetry ⮕ EMQX |
| 11 | **Integridad de Datos** | Borrado simple | Protección de **ROOT user** y validación de borrado cruzado |
| 12 | **Gestión de Errores** | Respuestas NestJS estándar | **Global Exception Filter** (Estandarización 24/7) |
| 13 | **Soporte SMTP** | No disponible | MailService dinámico con plantillas HTML y fire-and-forget |
| 14 | **Optimización Prod** | 1 Dockerfile básico | Multi-stage **Dockerfile.prod** optimizado |
| 15 | **Arquitectura Core** | Dependencias circulares | Lazy Resolution con `ModuleRef` + `forwardRef` |


---

## 🔍 Análisis Punto a Punto

---

### 1. PUNTO DE ENTRADA — `src/main.ts`

**Mejoras en la versión NEW:**

#### 1.1 Hardening con Helmet (Seguridad de Cabeceras)

```diff
+ import helmet from 'helmet';
+
+ async function bootstrap() {
+   const app = await NestFactory.create(AppModule);
+   app.use(helmet()); // Implementación de seguridad OWASP
+   // ...
+ }
```

**Impacto:** Protege la aplicación contra vulnerabilidades web comunes como XSS (Cross-Site Scripting), Clickjacking y Sniffing de tipos MIME mediante la configuración automática de cabeceras HTTP de seguridad (HSTS, Content-Security-Policy, etc.).

---

#### 1.2 Control de Abuso con Throttler (Rate Limiting)

```diff
+ // En app.module.ts
+ ThrottlerModule.forRoot([{
+   ttl: 60000,
+   limit: 100,
+ }]),
+ // En main.ts (Global Guard habilitado)
```

**Impacto:** Previene ataques de fuerza bruta y denegación de servicio (DoS) limitando el número de peticiones por IP a 100 por minuto. El proyecto OLD era totalmente vulnerable a ataques de inundación de peticiones.

---

#### 1.3 Infraestructura Dual: Soporte nativo para HTTPS

```diff
+ // NEW: Carga de certificados SSL/TLS para entorno de producción
+ const httpsOptions = {
+   key: readFileSync('certs/key.pem'),
+   cert: readFileSync('certs/cert.pem'),
+   ca: readFileSync('certs/cacert.pem'),
+ };
+ 
+ https.createServer(httpsOptions, expressApp).listen(HTTPS_PORT, () => {
+   logger.log(`🔒 HTTPS server started on port: ${HTTPS_PORT}`);
+ });
```

**Impacto:** Permite el cifrado de datos extremo a extremo (E2EE) entre los dispositivos IoT y el servidor sin depender exclusivamente de un proxy externo, cumpliendo con estándares de seguridad industrial.

---

#### 1.4 Integración de Swagger / OpenAPI Avanzado

```diff
- // OLD: Sin documentación de API
+ // NEW: Documentación interactiva con definición de servidores y esquemas
+ .addServer('/api/v1', 'Default API version')
+ .addBearerAuth()
```

**Impacto:** Además de la interfaz visual, define explícitamente el prefijo de ruta `/api/v1`, eliminando confusiones en el consumo de endpoints desde el frontend.

---

#### 1.5 Trust Proxy y Validación Estricta

```diff
+ //NEW: Configuración para reverse-proxy (Nginx/Apache)
+ app.getHttpAdapter().getInstance().set('trust proxy', true);
+ 
+ //NEW: Transformación automática de DTOs
+ transform: true,
```

**Impacto:** Asegura que `req.ip` reporte la IP real del cliente y no la del proxy, y garantiza que los datos entrantes (como strings de IDs) se conviertan automáticamente a los tipos numéricos o booleanos esperados en los servicios.


---

### 2. MÓDULO RAÍZ — `src/app.module.ts`

#### 2.1 Incorporación del `MailProviderModule`

```diff
- // OLD: Sin módulo de correo
+ // NEW: Módulo de correo electrónico transaccional cargado globalmente
+ import { MailProviderModule } from './modules/providers/mail/mail.module';
+
+ @Module({
+   imports: [
+     // ... todos los módulos anteriores ...
+     MailProviderModule,  // <-- NUEVO
+   ],
+ })
```

**Impacto:** Habilita el servicio de correo electrónico en toda la aplicación de forma centralizada, necesario para los flujos de verificación de cuenta, recuperación de contraseña y autenticación de dos factores (2FA).

---

### 3. ARQUITECTURA DE RESILIENCIA — `MqttService`

La mayor evolución core en la versión NEW es la transición de un cliente MQTT estático a un motor de resiliencia con auto-recuperación.

#### 3.1 Bucle de Recuperación Post-Arranque (Resilience Pattern)

```typescript
// NEW: Bucle persistente de auto-recuperación
public async tryInitializeSettingsWithRetry(): Promise<void> {
    const attemptInitialization = async () => {
        try {
            this.dataSettings = await this.settingsService.findGeneralSettings();
            if (!this.dataSettings) {
                this.logger.warn('General settings not found. Retrying in 60 seconds...');
                return;
            }
            // ... inicialización exitosa ...
            this.isInitialized = true;
        } catch (error) {
            this.logger.error(`Failed to load settings: ${error.message}. Retrying in 60 seconds...`);
        }
    };
    await attemptInitialization();
    if (!this.isInitialized) {
        this.settingsRetryInterval = setInterval(async () => {
            await attemptInitialization();
        }, 60000); 
    }
}
```

**Impacto:** En el proyecto OLD, si la base de datos no estaba lista al arrancar el backend (ej. en un cold start de Docker), el servicio MQTT fallaba permanentemente y requería un reinicio manual. En el NEW, el sistema se auto-cura intentando reconectarse cada 60 segundos hasta que la infraestructura esté lista.

---

#### 3.2 Resolución Lazy de Dependencias Circulares

```typescript
// NEW: Uso de ModuleRef para romper ciclos de dependencia
try {
  this.deviceSettingsService = this.moduleRef.get(DeviceSettingsService, { strict: false });
} catch {
  this.logger.warn('DeviceSettingsService not yet available. Retrying on first message.');
}
```

**Impacto:** Permite que servicios profundamente interconectados (Mqtt ↔ Settings ↔ Devices) se inicien sin bloquearse entre sí, mejorando la estabilidad del arranque del sistema.

---

### 5. MÓDULO DE AUTENTICACIÓN — `src/modules/auth/`

#### 3.1 `auth.module.ts` — Limpieza de dependencias circulares innecesarias

```diff
- // OLD: Importaba UsersModule (referencia circular innecesaria)
- import { UsersModule } from '../users/users.module';
- imports: [
-     TypeOrmModule.forFeature([AclEntity]),
-     forwardRef(() => UsersModule),   // dependencia circular
-     MqttProviderModule
- ]
+ // NEW: Módulo limpio, sin la referencia circular redundante
+ imports: [
+     TypeOrmModule.forFeature([AclEntity]),
+     MqttProviderModule
+ ]
```

**Impacto:** La eliminación del `forwardRef(() => UsersModule)` en el módulo limpia el árbol de dependencias, reduce el riesgo de errores de inicialización circular y mejora la legibilidad de la arquitectura del módulo.

---

#### 3.2 `auth.controller.ts` — Expansión de 1 endpoint a 7 endpoints

En el proyecto OLD, el controlador de autenticación tenía **un único endpoint**: `POST /auth/login`.

En el proyecto NEW, fue completamente reescrito y expandido a **7 endpoints** de autenticación:

| Método | Ruta | Descripción |
|--------|------|-------------|
| `POST` | `/auth/login` | Login básico con validación de verificación de email y check de 2FA |
| `POST` | `/auth/verify-2fa` | Verificación del código OTP de 6 dígitos para completar el 2FA |
| `POST` | `/auth/resend-2fa` | Reenvío del código OTP si el anterior expiró (ventana de 15 min) |
| `POST` | `/auth/forgot-password` | Dispara el email de recuperación de contraseña (anti-enumeration) |
| `GET`  | `/auth/reset-password` | Renderiza el formulario HTML de nueva contraseña (SSR) |
| `POST` | `/auth/reset-password` | Procesa el formulario y actualiza la contraseña en BD |

**Mejoras específicas en `POST /auth/login` (NEW):**

1. **Validación de cuenta verificada:** Si el usuario no ha confirmado su correo electrónico, se bloquea el login y se muestra el mensaje: *"Your account is not verified. Please check your email inbox to verify your account."*  
2. **Intercepción para 2FA:** Si el usuario tiene el 2FA habilitado, en lugar de devolver el JWT se envía el código OTP al email y retorna `{ requires2FA: true, userId, message }`.
3. **Eliminación del MQTT en el Login:** En el OLD, el login iniciaba una conexión MQTT directamente (`mqttService.doConnectUser()`), lo cual era arquitectónicamente incorrecto. En el NEW, esta responsabilidad se elimina del flujo de autenticación.
4. **Inyección de `UsersService` en lugar de `MqttService`:** El controlador ahora recibe el servicio de usuarios, que es el apropiado para las operaciones de verificación y 2FA.

**Smart URL Inference (en `forgot-password`, `reset-password`, `verify-email`):**

```typescript
// NEW: Detección inteligente de URL base para no romper los links en producción
let baseUrl = `${protocol}://${host}`;
if (host && (host.includes('api.iothost.org') ||
    (process.env.NODE_ENV === 'production' && (host.includes('127.0.0.1') || host.includes('localhost'))))) {
    baseUrl = 'https://api.iothost.org';
}
```

**Impacto:** Garantiza que los links en correos electrónicos siempre apunten al dominio público correcto, incluso cuando la app corre detrás de un proxy interno que reporta `127.0.0.1`.

---

#### 3.3 `auth.service.ts` — Corrección de Bug: ACLs sin `await`

```diff
- // OLD: Bug silencioso — el Map de promesas JAMÁS se espera
- const alcPromises = topics.map((topic, index) =>
-     this.createAndSaveAcl(...)
- )
- // No hay await, si falla, nadie se entera
+
+ // NEW: Corrección correcta con await + Promise.all
+ await Promise.all(
+     topics.map((topic, index) =>
+         this.createAndSaveAcl(...)
+     )
+ );
```

**Impacto:** En el OLD, al crear un usuario, las reglas ACL se creaban en un `Array` de promesas que nunca se esperaba. Si fallaban, el error era silencioso y el usuario quedaba en BD sin reglas ACL válidas en EMQX. El NEW corrige esto con `await Promise.all()`.

---

#### 3.4 `auth.service.ts` + `auth.dto.ts` — Documentación JSDoc completa

Todos los métodos, parámetros y propiedades de los DTOs ahora tienen documentación `JSDoc` profesional:

```typescript
/**
 * @description Compara la existencia de un nombre de usuario en la base de datos y,
 * de existir, ejecuta comprobación de hashes BCrypt sobre el Password Crudo.
 * @param {string} username - Credencial String ingresada en Login form.
 * @param {string} password - Contraseña cruda sin salar ingresada en Login.
 * @returns {Promise<UsersEntity | null>} El objeto del usuario validado o Nulo.
 */
public async validateUser(username: string, password: string): Promise<UsersEntity | null>
```

---

### 6. MÓDULO DE USUARIOS — `src/modules/users/`

#### 4.1 `users.entity.ts` — 7 nuevas columnas en la base de datos

La entidad `UsersEntity` pasó de **11 columnas** a **18 columnas**. Las 7 columnas nuevas son fundamentales para los flows de seguridad:

| Campo | Tipo | Descripción |
|-------|------|-------------|
| `isVerified` | `boolean (default: false)` | Flag que indica si el usuario verificó su correo electrónico |
| `verificationToken` | `text (select: false)` | Token criptográfico de un solo uso enviado por correo al registro |
| `resetPasswordToken` | `text (select: false)` | Token de un solo uso para el flujo "Olvidé mi contraseña" |
| `isTwoStepAuthEnabled` | `boolean (default: false)` | Flag de activación del segundo factor |
| `twoStepCode` | `text (select: false)` | Código OTP de 6 dígitos con tiempo de vida |
| `twoStepExpires` | `timestamp (select: false)` | Timestamp de expiración del código OTP (15 minutos) |
| `timezone` | `varchar(100) (default: 'America/La_Paz')` | Zona horaria del usuario para localización de timestamps |

**Nota de seguridad:** Todas las columnas sensibles (`verificationToken`, `resetPasswordToken`, `twoStepCode`, `twoStepExpires`) tienen `select: false`, lo que significa que **no son devueltas en ninguna query regular**, solo cuando se seleccionan explícitamente con `addSelect()`.

---

#### 4.2 `users.service.ts` — Expansión de 9 a 18+ métodos

La versión NEW duplica los métodos del servicio. Los nuevos métodos son:

**Nuevo: Verificación de Correo Electrónico**
- `verifyEmailToken(token)` — Valida el token y activa `isVerified = true`, quemando el token.

**Nuevo: Recuperación de Contraseña**
- `generatePasswordResetToken(email, baseUrl?)` — Genera un token de reset y envía el email. Devuelve `true` silenciosamente aunque el email no exista (anti-enumeration).
- `resetPasswordWithToken(token, newPassword)` — Valida el token, verifica la contraseña con regex de seguridad y actualiza la BD.  
- `consumeAndRotateToken(oldToken)` — Consume el token del link de email y genera uno nuevo para el formulario (previene re-uso del link).

**Nuevo: Two-Factor Authentication (2FA)**
- `toggleTwoStepAuth(userId, isEnabled)` — Activa o desactiva el 2FA limpiando códigos pendientes.
- `generateAndSendTwoStepCode(userId)` — Genera un OTP de 6 dígitos, lo guarda con expiry de 15 min y lo envía por correo en background.
- `verifyTwoStepCode(userId, code)` — Valida el OTP contra BD + timestamp de expiración, y lo limpia tras éxito.

**Nuevo: Búsqueda simplificada**
- `findOneSimple(userId)` — Localizador directo sin filtros RBAC (Control de Acceso Basado en Roles), para uso interno (guards, 2FA, etc.).

**Mejoras en métodos existentes:**

**`createNewUser()` — 4 mejoras importantes:**
1. Genera `verificationToken` de 32 bytes y crea el usuario con `isVerified: false` (si viene de web).
2. Los usuarios creados por ROOT (`USER_ORIGIN.ROOT`) se auto-verifican (`isVerified: true`).
3. Envía el email de verificación **de forma asíncrona** (no bloqueante) tras guardar en BD.
4. Acepta `baseUrl` opcional para construir la URL correcta del link.

**`deleteUserById()` — Eliminación en Cascada Profunda:**
```typescript
// OLD: Solo borraba el usuario de la tabla, sin limpiar sus datos
await this.usersRepository.delete(userId);

// NEW: Limpieza en cascada Macro a Micro con verificaciones de seguridad
// 1. Explicit check: Non-ROOT users can only delete themselves
if (userInfo.userAccess !== ACCESS_LEVEL.ROOT && userInfo.userId !== userId) {
    throw new HttpException('Permission denied', HttpStatus.FORBIDDEN);
}
// 2. Security check: ROOT users cannot be deleted
if (existingUser.userAccess === ACCESS_LEVEL.ROOT) {
    throw new HttpException('ROOT users cannot be deleted', HttpStatus.FORBIDDEN);
}
// 3. Destructive cleanup: Telemetry ⮕ Devices ⮕ Tasks ⮕ Bridge ⮕ User
await this.messagesService.deleteAllMessagesByUsername(existingUser.username);
// ... cleanup devices for each device ...
await this.usersRepository.delete(userId);
```

**Impacto:** Garantiza la integridad absoluta de la base de datos y de la infraestructura IoT (EMQX). Si un usuario es eliminado, no quedan registros huérfanos, tareas cron programadas "zombies" ni puentes activos en el broker consumiendo recursos.

También agrega **protección anti-eliminación de ROOT** y **verificación de permisos cruzados**:
```typescript
// No ROOTs pueden ser eliminados
if (existingUser.userAccess === ACCESS_LEVEL.ROOT) {
    throw new HttpException('ROOT users cannot be deleted from the system', HttpStatus.FORBIDDEN);
}
// No puedes eliminar a otro usuario (solo a ti mismo, a menos que seas ROOT)
if (userInfo.userAccess !== ACCESS_LEVEL.ROOT && userInfo.userId !== userId) {
    throw new HttpException('You do not have permission to delete another user', HttpStatus.FORBIDDEN);
}
```

**`finBy()` — Expansión de campos ocultos seleccionados:**
```diff
- // OLD: Solo seleccionaba el password
- .addSelect('user.password')
+
+ // NEW: También expone campos de 2FA para uso interno
+ .addSelect(['user.password', 'user.isTwoStepAuthEnabled', 'user.twoStepCode', 'user.twoStepExpires'])
```

**`findAllUsers()` — Búsqueda textual libre:**
```diff
- // OLD: Lista sin filtro, con console.log de depuración
- console.log(limit, offset);
- const [users, count] = await this.usersRepository.createQueryBuilder('users').getManyAndCount();
+
+ // NEW: Filtro de búsqueda textual por nombre, apellido o email. Sin console.log
+ if (paginationDto.search) {
+     queryBuilder.andWhere(
+         '(users.username LIKE :search OR users.firstName LIKE :search OR users.lastName LIKE :search OR users.email LIKE :search)',
+         { search: `%${paginationDto.search}%` }
+     );
+ }
```

---

#### 4.3 `users.controller.ts` — Expansión a 10 endpoints con Swagger

El controlador de usuarios en NEW tiene **10 endpoints** (vs 8 en OLD), con full documentación Swagger:

| Método | Ruta | NEW | OLD |
|--------|------|-----|-----|
| `POST` | `/users/register` | ✅ Con URL inference | ✅ Sin URL inference |
| `POST` | `/users/register/root` | ✅ NUEVO — Root crea usuarios auto-verificados | ❌ No existe |
| `GET`  | `/users/find/:userId` | ✅ Con Swagger | ✅ Sin Swagger |
| `GET`  | `/users/all` | ✅ Con Swagger | ✅ Sin Swagger |
| `PUT`  | `/users/update/:userId` | ✅ Con Swagger | ✅ Sin Swagger |
| `DELETE` | `/users/delete/:userId` | ✅ Con cascada + Swagger | ✅ Solo delete simple |
| `PUT`  | `/users/update/password/:userId` | ✅ Con Swagger | ✅ Sin Swagger |
| `POST` | `/users/toggle-2fa` | ✅ NUEVO | ❌ No existe |
| `GET`  | `/users/verify-email` | ✅ NUEVO — Webhook de verificación | ❌ No existe |

---

**Nuevo: Seguridad de Tokens y Recuperación**
- `consumeAndRotateToken(oldToken)` — **NUEVO** — Rotación de tokens: al hacer clic en el email, el token original se quema y se genera uno nuevo para el formulario, previniendo ataques de reuso de links de correo.
- `resetPasswordWithToken(token, newPassword)` — **NUEVO** — Validación estricta con **Regex de seguridad** (8+ chars, mayúscula, minúscula, número, especial).
- `generatePasswordResetToken(email)` — **NUEVO** — Soporte **Anti-Enumeration**: el sistema responde éxito aunque el correo no exista, evitando que atacantes descubran qué correos están registrados.

---

### 7. ENRUTAMIENTO INTELIGENTE DE MENSAJES — `routeMessage`

Una mejora clave en el "New Core" es cómo se procesan los paquetes IoT entrantes, desacoplándolos de la estructura de tópicos MQTT.

#### 7.1 Router por Payload Type

```typescript
// NEW: Identificación de propósito por contenido, no por tópico
private routeMessage(topic: string, message: Buffer): void {
  const payload = JSON.parse(message.toString());
  
  if (payload?.type === 'settings_report') {
    this.deviceSettingsService!.upsertDeviceData(...);
  }
  
  if (payload?.type === 'request' && payload?.action === 'get_settings') {
    this.deviceSettingsService!.handleDeviceSyncRequest(...);
  }
}
```

**Impacto:** El sistema ahora es agnóstico a los tópicos. El usuario puede renombrar sus tópicos en el ESP32 o en el Backend, y el sistema seguirá funcionando siempre que el JSON contenga el campo `type` correcto. El proyecto OLD dependía de expresiones regulares frágiles sobre strings de tópicos.

---

### 8. MÓDULO DE MENSAJES — `src/modules/messages/`

Este módulo es uno de los que más radicalmente evolucionó. En el OLD era apenas un receptor de webhooks. En el NEW se convierte en un **motor completo de telemetría con persistencia, analytics y CRUD**.

#### 5.1 `messages.service.ts` — De 17 líneas a 332 líneas

**OLD:** El servicio tenía un único método de 17 líneas total:
```typescript
public async updateDeviceConnection(newMessageData: IMqttMessage): Promise<void>{
    const status: { connected: boolean } = JSON.parse(newMessageData.payload);
    await this.deviceService.updateDeviceConnection(newMessageData.clientid, status.connected);
}
```

**NEW:** El servicio tiene **6 métodos especializados**, inyecta el repository de `MessageEntity` y añade un Logger:

| Método | Descripción |
|--------|-------------|
| `updateDeviceConnection()` | Reescrito: ahora detecta si es topic `/status` o `/device` — si es `/device` y transmitió algo, asume que está online |
| `saveTelemetry()` | **NUEVO** — Persiste el payload MQTT en PostgreSQL como datos de serie temporal |
| `findAllMessages()` | **NUEVO** — Lista paginada con 7 filtros dinámicos: qos, username, event, clientid, topic, startDate, endDate, search |
| `getAnalyticsByDeviceId()` | **NUEVO** — Motor analítico que transforma datos JSONB de PostgreSQL a series `[ms, value]` para ApexCharts |
| `deleteMessageById()` | **NUEVO** — Delete individual de un registro telemétrico con RBAC (Control de Acceso Basado en Roles) |
| `deleteAllMessagesByClientId()` | **NUEVO** — Bulk delete por serial de dispositivo (purge) con RBAC (Control de Acceso Basado en Roles)|
| `deleteAllMessagesByUsername()` | **NUEVO** — Purge masivo para limpieza cascada al eliminar usuario |

**Detalle de `getAnalyticsByDeviceId()`:**
- Soporta selección de claves específicas del JSON (`keys=temp,humidity`) o auto-descubrimiento
- Convierte booleanos MQTT (`'true'` → `1`) a numéricos para ser ploteables en gráficas
- Aplica una **blacklist** de metadata de firmware para no plotear strings no numéricos
- Por defecto devuelve los últimos **7 días** de datos si no se especifica rango

---

#### 5.2 `messages.controller.ts` — De 1 endpoint a 5 endpoints

**OLD (32 líneas):** Un único `POST /messages/register` que solo procesaba el webhook de EMQX para actualizar conexión de dispositivos, sin persistencia ni broadcast WebSocket.

**NEW (134 líneas):** 5 endpoints con documentación Swagger completa:

| Método | Ruta | Descripción |
|--------|------|-------------|
| `POST` | `/messages/register` | Webhook EMQX — ahora persiste telemetría y hace broadcast WebSocket |
| `GET`  | `/messages/all` | **NUEVO** — Lista histórico de telemetría paginado y filtrable |
| `GET`  | `/messages/analytics/:deviceId` | **NUEVO** — Series temporales para gráficas ApexCharts |
| `DELETE` | `/messages/delete/:messageId` | **NUEVO** — Elimina un registro por UUID |
| `DELETE` | `/messages/deleteAll/:clientId` | **NUEVO** — Limpia toda la historia de un dispositivo |

**Mejora en `POST /messages/register` (NEW):**
```diff
- // OLD: Solo actualizaba conexión si topic terminaba en /status
- if (/\/status$/.test(newMessageData.topic)) {
-     this.messageService.updateDeviceConnection(newMessageData);
- }
+
+ // NEW: Detecta status + device, persiste telemetría y hace broadcast WebSocket
+ if (/\/(status|device)$/.test(newMessageData.topic)) {
+     this.messageService.updateDeviceConnection(newMessageData);
+ }
+ if (/\/device$/.test(newMessageData.topic)) {
+     await this.messageService.saveTelemetry(newMessageData);   // persiste en BD
+ }
+ await this.webscoketsGateway.sendMessageWs(newMessageData.payload); // push WebSocket
```

---

#### 5.3 Nuevos archivos: `message.entity.ts`, `message-pagination.dto.ts`, `message-analytics.dto.ts`

Estos 3 archivos son exclusivos del proyecto NEW:

**`message.entity.ts`:** Entidad TypeORM para la tabla `messages` (series de tiempo MQTT) con campos: `qos`, `topic`, `clientid`, `username`, `event`, `id_message`, `payload` (tipo `jsonb`).

**`message-pagination.dto.ts`:** DTO enriquecido con 7 filtros opcionales para el endpoint de listado.

**`message-analytics.dto.ts`:** DTO con `startDate`, `endDate` y `keys` (CSV de claves a extraer del JSON).

---

### 9. MÓDULO DE DISPOSITIVOS — `src/modules/devices/`

#### 6.1 `devices.service.ts` — 4 mejoras funcionales importantes

**Mejora 1 — `createNewDevice()` usa `deviceSerial` en lugar de `deviceName` para el bridge EMQX:**
```diff
- // OLD: El bridge se nombraba con el deviceName (puede tener caracteres inválidos)
- name: deviceWithUser.deviceName,
+
+ // NEW: El bridge se nombra con el deviceSerial (más seguro, único, compatible con EMQX)
+ name: deviceWithUser.deviceSerial,
```

**Impacto:** El `deviceSerial` es un identificador técnico (ej. `ESP32-ABC123`) más apropiado que el `deviceName` (ej. `"Bomba Principal #2"`) que podría contener espacios o caracteres especiales que EMQX no acepta en nombres de bridges.

**Mejora 2 — `createNewDevice()` ahora retorna `status: true`:**
```diff
- // OLD: Retorna { message, device }
- return { message: `...`, device: savedDevice };
+
+ // NEW: Retorna { status, message, device }
+ return { status: true, message: `...`, device: savedDevice };
```

**Mejora 3 — `deleteDeviceById()` — Limpieza en cascada antes de eliminar:**
```diff
- // OLD: Solo borraba el device y sus bridges EMQX
- await this.deviceRepository.delete(deviceId);
+
+ // NEW: Cascade ordenado MACRO → MICRO
+ // 1. Limpia todos los mensajes de telemetría del dispositivo
+ await this.messagesService.deleteAllMessagesByClientId(existingDevice.deviceSerial, userInfo);
+ // 2. Limpia todas las tareas (cron jobs) del dispositivo
+ await this.taskService.deleteAllTasksByDeviceSerial(existingDevice.deviceSerial, userInfo);
+ // 3. Borra el dispositivo de BD
+ await this.deviceRepository.delete(deviceId);
```

**Mejora 4 — `findAllDevices()` — Nuevo filtro de búsqueda textual libre:**
```diff
- // OLD: Solo filtraba por tipo de dispositivo
+ // NEW: Filtro adicional de búsqueda por nombre o serial
+ if (paginationDto.search) {
+     queryBuilder.andWhere(
+         '(devices.deviceName LIKE :search OR devices.deviceSerial LIKE :search)',
+         { search: `%${paginationDto.search}%` }
+     );
+ }
```

---

#### 6.2 Nuevos archivos: `DeviceSettingsEntity`, `DeviceSettingsService`, `DeviceSettingsController`

Este sub-módulo es **completamente nuevo en el proyecto NEW** y no tiene equivalente en OLD. Implementa el sistema de **Cloud Sync** para configuración bidireccional con los ESP32:

**`device-settings.entity.ts` — Tabla `device_settings` con relación `OneToOne` hacia el dispositivo:**

| Campo | Tipo | Descripción |
|-------|------|-------------|
| `deviceData` | `jsonb` | Snapshot de config real reportada por el ESP32 vía MQTT |
| `platformData` | `jsonb` | Config deseada editada desde la plataforma web |
| `isSynced` | `boolean` | Flag de consistencia entre ambas copias |
| `lastDeviceReport` | `timestamp` | Última vez que el ESP32 reportó su config |
| `lastPlatformPush` | `timestamp` | Última vez que se envió config desde la plataforma |

**`device-settings.controller.ts` — 7 endpoints para control remoto del hardware:**

| Método | Ruta | Descripción |
|--------|------|-------------|
| `GET`    | `/devices/:deviceId/settings` | Obtiene el estado de sync (deviceData vs platformData) |
| `PUT`    | `/devices/:deviceId/settings/platform` | Actualiza la config deseada en cloud |
| `POST`   | `/devices/:deviceId/settings/push/wifi` | Envía config WiFi al ESP32 vía MQTT |
| `POST`   | `/devices/:deviceId/settings/push/mqtt` | Envía config MQTT al ESP32 vía MQTT |
| `POST`   | `/devices/:deviceId/settings/push/time` | Envía config de hora/zona al ESP32 vía MQTT |
| `POST`   | `/devices/:deviceId/settings/pull` | Solicita al ESP32 que reenvíe su config actual |
| `POST`   | `/devices/:deviceId/restart` | **Reinicio remoto** del ESP32 vía MQTT |
| `POST`   | `/devices/:deviceId/restore` | **Restauración de fábrica** del ESP32 vía MQTT |

---

### 10. MÓDULO DE PROVEEDORES — `src/modules/providers/`

#### 7.1 Nuevo: `MailProviderModule` + `MailService`

El proyecto NEW incorpora un servicio completo de correo electrónico transaccional implementado con **Nodemailer** (`nodemailer@^8.0.1`):

**Arquitectura del servicio:**
- El `MailService` obtiene la configuración SMTP dinámicamente desde `SettingsService` (BD), no desde variables de entorno fijas.
- Implementa un patrón **Fail-Safe**: Si no hay configuración SMTP en BD, el error se registra en logs pero **no interrumpe** el flujo principal (el usuario se crea/la password se resetea de todas formas).
- Los envíos son **no-bloqueantes** (fire-and-forget con `.catch()`) para no añadir latencia al endpoint que los dispara.

**3 métodos de envío con sus plantillas HTML:**

| Método | Asunto del Correo | Plantilla |
|--------|------------------|-----------|
| `sendVerificationEmail()` | `💡 Verifica tu Cuenta - Action Required` | Link único de verificación |
| `sendPasswordResetEmail()` | `🔒 Password Reset Request` | Link único de reset con token rotatorio |
| `sendTwoStepCodeEmail()` | `🔐 Tu código de seguridad - 2FA` | Código OTP de 6 dígitos |

**Configuración dinámica de SMTP desde BD:**
```typescript
private async createTransporter() {
    const settings = await this.settingsService.findGeneralSettings();
    if (!settings || !settings.smtpHost) {
        throw new Error('No valid SMTP settings found in database');
    }
    return nodemailer.createTransport({
        host: settings.smtpHost, port: Number(settings.smtpPort),
        secure: settings.smtpSecure,
        auth: { user: settings.smtpUser, pass: settings.smtpPassword },
    });
}
```

---

#### 10.2 Reactividad de Configuraciones en Tiempo Real

```typescript
// NEW: El sistema reacciona a cambios en BD sin reiniciar
public async updateSettingById(updateSettingData: UpdaGeneralSettinsDto, settingId: string): Promise<any> {
    await this.settingsRepository.update(settingId, updateSettingData);
    
    // Auto-reconfiguración inmediata
    await this.mqttService.tryInitializeSettingsWithRetry();
    await this.emqxApiService.refreshSettings();
}
```

**Impacto:** Elimina el tiempo de inactividad. Si el administrador cambia las credenciales del Broker MQTT o del servidor SMTP desde el panel web, el backend detecta el cambio e intenta re-inicializar los proveedores en caliente. El proyecto OLD requería apagar y encender el proceso Node.js para tomar nuevos cambios de configuración.

---

### 11. NUEVAS DEPENDENCIAS — `package.json`

El proyecto NEW añade 3 nuevas dependencias de producción:

| Paquete | Versión | Propósito |
|---------|---------|-----------|
| `@nestjs/swagger` | `^11.2.6` | Decoradores para Swagger/OpenAPI y generación del documento |
| `swagger-ui-express` | `^5.0.1` | Sirve la interfaz web interactiva de Swagger |
| `nodemailer` | `^8.0.1` | Motor de envío de correo SMTP transaccional |
| `@types/nodemailer` | `^7.0.11` | Tipos TypeScript para Nodemailer (devDependency) |

---

### 12. MIGRACIONES DE BASE DE DATOS

**OLD:** Tiene 10 migraciones con nombres autogenerados (`$npm_config_name`).

**NEW:** Tiene 8 migraciones, pero **4 de ellas tienen nombres semánticos descriptivos**:

| Migración | Descripción |
|-----------|-------------|
| `AddEmailVerification` | Agrega columnas `isVerified` y `verificationToken` |
| `AddPasswordRecovery` | Agrega columna `resetPasswordToken` |
| `AddTwoStepAuthFields` | Agrega columnas `isTwoStepAuthEnabled`, `twoStepCode`, `twoStepExpires` |
| `RemoveUniqueFromMessages` | Elimina constraint UNIQUE que impedía múltiples mensajes por dispositivo |

La migración `RemoveUniqueFromMessages` es crítica: en el OLD la tabla de mensajes tenía un constraint UNIQUE que impedía guardar más de un registro del mismo dispositivo, haciendo imposible el historial de telemetría.

---

### 13. NUEVOS ARCHIVOS DE INFRAESTRUCTURA

#### 10.1 `Dockerfile.prod` (NEW solamente)

El proyecto NEW añade un segundo Dockerfile optimizado para producción:
- Multi-stage build (build → producción)
- Sin herramientas de desarrollo
- Imagen final más pequeña

#### 10.2 `scripts/` (NEW solamente)

El proyecto NEW tiene una carpeta `scripts/` que no existe en OLD, conteniendo scripts de utilidad para operaciones de mantenimiento/deployment.

#### 10.3 `API_DOCUMENTATION.md` (NEW solamente)

Archivo de documentación de referencia de la API en formato Markdown (3.5 KB) para distribución sin UI.

---

### 14. CALIDAD DE CÓDIGO

#### 11.1 Documentación JSDoc

En el proyecto NEW, **absolutamente todas las clases, métodos y propiedades relevantes** tienen documentación JSDoc completa con `@description`, `@param`, `@returns` y `@throws`. Esto aplica a:

- `AuthService` — 4 métodos documentados
- `AuthController` — 7 endpoints documentados
- `UsersService` — 18 métodos documentados
- `DevicesService` — 8 métodos documentados
- `MessagesService` — 6 métodos documentados
- `MailService` — 4 métodos documentados
- `UsersEntity` — 18 propiedades documentadas con `@Column` JSDoc
- `DevicesEntity`, `DeviceSettingsEntity`, `MessageEntity` — todas documentadas

#### 11.2 Decoradores Swagger en todos los Controllers

El proyecto NEW decora todos sus controllers con:
- `@ApiTags()` — Agrupa endpoints por categoría en la UI
- `@ApiBearerAuth()` — Indica que el endpoint requiere JWT
- `@ApiOperation()` — Describe el propósito del endpoint
- `@ApiResponse()` — Documenta los códigos HTTP posibles

#### 11.3 Eliminación de código de debug

```diff
- // OLD: console.log de debug dejado en producción
- console.log(limit, offset);
+
+ // NEW: Eliminado. Los logs usan el Logger de NestJS correctamente
```

---

## 📊 Tabla Comparativa Final (Actualizada)

| Criterio | OLD | NEW |
|----------|-----|-----|
| Archivos fuente totales | 73 | 81 |
| Endpoints REST totales | ~18 | ~42 |
| Métodos de servicio | ~35 | ~65+ |
| Autenticación | Login básico | Email Verify + 2FA + Password Recovery |
| Seguridad HTTP | Vulnerable | **Helmet** + **Throttler** (Rate Limit) |
| Transporte | HTTP solamente | **HTTP + HTTPS** (Nativo) |
| Resiliencia | Crítica (Falla en cold start) | **Auto-Retry Loop** (Resilience Pattern) |
| Gestión de Errores | Estándar NestJS | **Global Exception Filter** (Personalizado) |
| Telemetría IoT | En memoria (volátil) | Persistida en BD + Analytics (JSONB) |
| IoT Routing | Basado en tópicos (Regex) | **Smart Payload Router** (Type-based) |
| Device Cloud Sync | No existe | Pull/Push/Restart/Restore Remoto |
| Password Reset | Token estático | **Token Rotation** + Regex Validation |
| Eliminación | Borrado simple | **Deep Cascade Cleanup** (Macro ⮕ Micro) |
| SMTP / Email | Inexistente | 3 Plantillas HTML + Config Dinámica |
| JSDoc / Swagger | Mínimo / Ninguno | **Cobertura 100%** |
| Docker | 1 Archivo | **Multi-stage Dev & Prod** |

---

*Análisis completado el 24 de Marzo, 2026. Todos los datos provienen de la inspección directa del código fuente sin inferencias ni suposiciones.*
