# Actualizaciones de Código

> Registro de cambios aplicados al proyecto IOT VERSION 2 (Backend API + Frontend).

---

## 2026-12-07 — Vista de Configuración (Settings)

### Contexto

La vista de Configuración del frontend (`src/pages/settings.vue`, solo ROOT) ya estaba construida
esperando tres cosas que la API desplegada en el VPS no tenía:

1. Un endpoint `GET /settings` (el backend solo exponía `GET /settings/exists`).
2. Respuestas con secretos **enmascarados** mediante flags `hasXxx`
   (`hasEmqxApiSecretKey`, `hasMqttApiPassword`, `hasSmtpPassword`, `hasTelegramBotToken`).
3. Una clave de respuesta consistente `settings` en create/update
   (el update devolvía `setting` en singular y la entidad completa).

Además, las respuestas antiguas devolvían la entidad completa con los secretos
**descifrados en claro** (el `EncryptionTransformer` descifra al leer de BD),
lo que exponía `emqxApiSecretKey`, `mqttApiPassword`, `smtpPassword` y
`telegramBotToken` en cada respuesta HTTP.

### Cambios en el Backend (`Backend/api/src/modules/settings/`)

**`services/settings.service.ts`**
- Nueva interfaz `PublicGeneralSettings`: proyección pública sin secretos,
  con flags booleanos `hasXxx` e incluye `emqxApiKey` (no sensible, se muestra en UI).
- Nuevas interfaces de respuesta `GetSettingsResponse` y `SaveSettingsResponse`.
- Nuevo método `toPublicSettings(entity)`: enmascara los secretos como flags `hasXxx`.
- Nuevo método `findGeneralSettingsPublic()`: devuelve la configuración enmascarada o `null`.
- `createNewSettings()` ahora devuelve `SaveSettingsResponse` con la proyección enmascarada.
- `updateSettingById()` ahora devuelve la clave `settings` (antes `setting`)
  con la proyección enmascarada. Mantiene la re-inicialización en caliente de
  MQTT (`tryInitializeSettingsWithRetry`) y EMQX (`refreshSettings`).

**`controllers/settings.controller.ts`**
- Nuevo endpoint `GET /settings` (ROOT): devuelve
  `{ status, message, settings }` con la proyección enmascarada,
  o `settings: null` si la tabla está vacía.
- `POST /settings/register` y `PUT /settings/update/:settingId` tipados con
  `SaveSettingsResponse`.
- `GET /settings/exists` se mantiene sin cambios por compatibilidad.
  NOTA: ese endpoint sigue devolviendo la entidad completa con secretos
  descifrados; valorar deprecarlo o enmascararlo cuando ningún cliente lo use.

### Cambios en el Frontend (`Frontend/src/`)

- `pages/settings.vue`: actualizado el mensaje informativo del caso 404 para
  indicar que hay que redesplegar la API en Easypanel.
- `services/settings.service.ts` y `types/settings.ts` ya estaban alineados con
  la nueva API (`GET /settings`, flags `hasXxx`, clave `settings`); sin cambios.

### Estado verificado

- `npm run build` (backend NestJS): OK.
- `npm run typecheck` (frontend vue-tsc): OK.
- `npm run build` (frontend vite): OK.
- API desplegada (api.iot.gammaautomations.es): `GET /api/v1/settings` → 404
  (aún sin redesplegar), `GET /api/v1/settings/exists` → 401 (existe, requiere JWT).

### Pendiente (despliegue)

1. Subir los cambios del backend al repo que consume Easypanel y redesplegar el
   servicio de la API.
2. Tras el redespliegue, entrar como ROOT en el frontend y comprobar:
   - El menú lateral muestra "Configuración" solo para usuarios ROOT.
   - La vista carga la configuración existente con secretos enmascarados.
   - Guardar cambios actualiza y re-inicializa MQTT/EMQX en caliente.

---

## 2026-12-07 (2) — Capa de compatibilidad con la API legacy desplegada

### Contexto

El VPS confirmó (log de RouterExplorer) que la API desplegada solo expone:
`POST /settings/register`, `GET /settings/exists`, `DELETE /settings/delete/:settingId`
y `PUT /settings/update/:settingId`. No existe `GET /settings` y el update devuelve
la clave `setting` (singular) con la entidad completa.

### Cambios en el Frontend (`Frontend/src/services/settings.service.ts`)

Se reescribió el servicio con una capa de compatibilidad que funciona contra
**ambas** versiones del backend (legacy desplegado y nuevo tras redespliegue):

- `get()`: intenta `GET /settings` (nuevo, enmascarado); si responde 404 cae a
  `GET /settings/exists` (legacy).
- Nueva función `normalizeSettings()`: acepta la proyección enmascarada (flags
  `hasXxx`) o la entidad cruda legacy (secretos en claro) y devuelve siempre la
  forma `GeneralSettings` que consume la UI. Los secretos en claro de la
  respuesta legacy se convierten en flags y se descartan (nunca llegan al form).
- `update()`: acepta la clave `settings` (nuevo backend) o `setting` (legacy).
- `create()`: normaliza igualmente la entidad cruda que devuelve el register legacy.

### Estado verificado

- `npm run typecheck` (vue-tsc): OK.
- `npm run build` (vite): OK.
- Con la API legacy desplegada, la vista de Configuración carga y guarda sin
  redespliegue. Cuando se redespliegue el backend con `GET /settings`, el
  frontend usará automáticamente el endpoint seguro (los secretos dejarán de
  viajar en claro por la red).

---

## 2026-12-10 — Módulo `profiles` completado en el backend

### Contexto

El módulo `Backend/api/src/modules/profiles` existía con la entidad
`ProfileEntity`, los DTOs (`ProfileDto`, `UpdateprofileDto`) y el
`EncryptionTransformer`, pero sin lógica: servicio y controlador eran stubs
vacíos y el módulo no registraba la entidad en TypeORM.

### Cambios en el Backend

- `entities/profiles.entity.ts`: la columna `telegramBotToken` ahora usa
  `transformer: new EncryptionTransformer()` (cifrado AES-256-CBC en DB,
  descifrado transparente en lectura).
- `services/profile.service.ts`: implementado con:
  - `toPublicProfile()`: proyección pública que enmascara el token como flag
    `hasTelegramBotToken` (el secreto nunca sale de la API en claro).
  - `findProfileByUserId()` / `findMyProfile()`: lectura del perfil del
    usuario autenticado.
  - `updateMyProfile()`: upsert (crea el perfil si el usuario aún no tiene).
    Un `telegramBotToken` vacío o ausente conserva el valor actual.
- `controllers/profile.controller.ts`: endpoints protegidos con
  `AuthGuard` + `AccessLevelGuard`, `@Access('ADMIN', 'ROOT')`:
  - `GET /profile` — perfil del usuario autenticado (proyección enmascarada).
  - `PUT /profile/update` — actualización parcial del propio perfil.
- `profile.module.ts`: registra `TypeOrmModule.forFeature([ProfileEntity])`
  y exporta el servicio. El módulo ya estaba importado en `app.module.ts`.

### Contrato de respuesta

Envelope `{ status, message, profile }`. `profile` es la proyección
`PublicProfile`: `id, avatar, country, phone, emailEnableSend,
telegramChatId, hasTelegramBotToken, telegramEnableSend, createdAt,
updatedAt`.

### Estado verificado

- `npm run build` (nest build) en `Backend/api`: OK.

### Pendiente

1. Redesplegar la API en Easypanel (la tabla `profiles` se crea/ajusta con el
   `synchronize` de TypeORM).
2. Si el frontend necesita vista de perfil: crear `src/services/profile.service.ts`
   consumiendo `GET /profile` y `PUT /profile/update` (placeholder
   '•••••••• (configurado)' para el token cuando `hasTelegramBotToken` sea true;
   enviar `telegramBotToken` solo si el usuario escribe uno nuevo).

### Fix post-despliegue (mismo día)

`UnknownDependenciesException: AuthGuard (?, Reflector)` al arrancar: el
`AuthGuard` inyecta `UsersService`, así que `ProfileModule` debe importar
`UsersModule` (que lo exporta), igual que hace `SettingsModule`. Añadido
`UsersModule` a `imports` de `profile.module.ts`. `nest build`: OK.

---

## 2026-12-10 (2) — Vista de Perfil en el frontend

### Contexto

El módulo `profiles` del backend ya está desplegado en el VPS. Se crea la
vista de perfil para que cualquier usuario autenticado gestione sus datos
personales y sus preferencias de notificación (email / Telegram).

### Cambios en el Frontend

- `src/types/profile.ts`: tipos `UserProfile` (proyección pública con flag
  `hasTelegramBotToken`), `ProfilePayload`, `GetProfileResponse`,
  `SaveProfileResponse`.
- `src/services/profile.service.ts`: `get()` → `GET /profile`;
  `update(payload)` → `PUT /profile/update`. Sin capa legacy: la API del VPS
  ya está actualizada.
- `src/pages/profile.vue` (ruta `/profile`, accesible por cualquier usuario
  con sesión):
  - Datos personales: avatar (URL + vista previa), país (ISO alfa-2, combobox
    con países frecuentes, validación `^[A-Z]{2}$`), teléfono con validación
    E.164 (`^\+[1-9]\d{1,14}$`, acorde a la regex del DTO del backend).
  - Notificaciones: switches `emailEnableSend` / `telegramEnableSend`; los
    campos de Telegram se deshabilitan si el switch está apagado.
  - Secreto: `telegramBotToken` se muestra con placeholder
    '•••••••• (ya configurado; escribe para cambiar)' cuando
    `hasTelegramBotToken` es true y SOLO se envía si el usuario escribe un
    valor nuevo (vacío = conservar). Ojo para ver/ocultar.
  - Si el usuario aún no tiene perfil (`profile: null`), se muestra un aviso
    informativo y el primer guardado lo crea (upsert del backend).
- `src/navigation/vertical/index.ts`: nueva entrada "Mi Perfil"
  (icono `tabler-user-circle`) visible para todos los usuarios.

### Estado verificado

- `npm run typecheck` (vue-tsc): OK.
- `npm run build` (vite): OK (chunk `profile-*.js` generado).

### Pendiente

- Probar contra el VPS: entrar con un usuario, abrir "Mi Perfil", guardar
  datos y confirmar que el token de Telegram nunca viaja de vuelta en claro
  (respuesta con `hasTelegramBotToken`).

---

## 2026-12-11 — Módulo general-settings: endpoints completados

### Contexto

El módulo `general-settings` (ajustes de marca, contacto y redes de la
aplicación) existía como esqueleto: entidad `GeneralSettingsAppEntity`, DTO
`GeneralSettingsAppDto` (con los decoradores `@Trim`/`@EmptyToNull` de
`src/common/decorators/transform.decorators.ts`) y `UpdateGeneralSettingsDto`,
pero el servicio y el controlador estaban vacíos. El módulo ya estaba
importado en `app.module.ts`.

### Cambios en el Backend (`Backend/api/src/modules/general-settings/`)

**`entities/general-settings.entity.ts`**
- Las columnas `nullable: true` pasan de `string` a `string | null` en el tipado
  TS (ya lo estaba `phone`); corrige los errores TS2740/TS2345 al hacer
  `save`/`update` con DTOs que admiten `null`.

**`services/general-settings.service.ts`**
- Implementado con el patrón singleton del `SettingsService` (sin secretos en
  esta entidad, por lo que no hay proyección enmascarada).
- Interfaces `GetGeneralSettingsResponse` / `SaveGeneralSettingsResponse`
  con el sobre habitual `{ status, message, settings }`.
- `createSettings()`: alta única; 400 si ya existe una fila.
- `findSettings()`: devuelve la fila única o `null`.
- `findSettingById()`: 404 si no existe.
- `updateSettingById()`: actualiza y vuelve a leer la fila persistida
  (no mezcla el DTO sobre la entidad en memoria).
- `deleteSettingById()`: borrado con restauración si falla.

**`controllers/general-settings.controller.ts`** — endpoints:
- `GET /general-settings` — cualquier usuario autenticado (son datos de marca
  no sensibles; sin `@Access`, el `AccessLevelGuard` deja pasar a cualquier
  usuario con JWT). Devuelve `{ status, message, settings }` o `settings: null`.
- `POST /general-settings/register` — ROOT. Alta única (400 si ya existe).
- `PUT /general-settings/update/:settingId` — ROOT.
- `DELETE /general-settings/delete/:settingId` — ROOT.
- Guardas `AuthGuard` + `AccessLevelGuard` a nivel de controlador.

**`general-settings.module.ts`**
- `imports: [UsersModule, TypeOrmModule.forFeature([GeneralSettingsAppEntity])]`
  (`UsersModule` es imprescindible: `AuthGuard` inyecta `UsersService`).
- `exports: [GeneralSettingsService, TypeOrmModule]`.

### Estado verificado

- `npm run build` (backend NestJS): OK.

### Pendiente (despliegue)

1. Subir los cambios del backend al repo que consume Easypanel y redesplegar
   la API. La migración de la tabla `general_settings_app` corre por
   sincronización/migración según configuración del despliegue.
2. Tras el redespliegue, comprobar con JWT de ROOT:
   `POST /api/v1/general-settings/register` crea la fila única y
   `GET /api/v1/general-settings` la devuelve con cualquier usuario autenticado.

---

## 2026-12-11 (2) — Vista de Ajustes Generales en el frontend (solo ROOT)

### Contexto

El módulo `general-settings` ya está desplegado en el VPS (verificado:
`GET /api/v1/general-settings` y `POST /api/v1/general-settings/register`
responden 401 sin JWT, no 404). Se crea la vista para gestionar la marca,
apariencia, contacto y redes sociales de la aplicación.

### Cambios en el Frontend (`Frontend/src/`)

- `types/general-settings.ts`: `GeneralSettingsApp` (refleja la entidad, sin
  secretos), `GeneralSettingsAppPayload`, `GetGeneralSettingsAppResponse`,
  `SaveGeneralSettingsAppResponse`.
- `services/general-settings.service.ts`: `get()` → `GET /general-settings`;
  `create(payload)` → `POST /general-settings/register`;
  `update(id, payload)` → `PUT /general-settings/update/:settingId`.
  Sin capa legacy: la API del VPS ya está actualizada.
- `pages/general-settings.vue` (ruta `/general-settings`,
  `meta.requiresRoot: true`) con 4 pestañas (VTabs):
  - **Aplicación**: nombre de la aplicación, zona horaria (combobox IANA),
    descripción del sitio, palabras clave, copyright.
  - **Apariencia**: logotipo y favicon (nombre de archivo de imagen, regex
    `/^\w[\w.-]*\.(png|jpe?g|webp|svg|gif|ico)$/i`, espejo del DTO).
  - **Contacto**: dirección postal, correo de contacto, teléfono E.164.
  - **Redes Sociales**: Facebook, X (Twitter), YouTube (solo URLs https://).
- Validaciones cliente espejo de `general-settings.dto.ts` (longitudes,
  E.164, https-only, archivo de imagen).
- Los campos NOT NULL (nombre, timezone, logo, favicon) se envían siempre;
  los nullable se envían también siempre y una cadena vacía borra el campo
  (el `EmptyToNull` del backend la convierte en `null`).
- `navigation/vertical/index.ts`: nueva entrada "Ajustes Generales"
  (icono `tabler-settings-cog`) solo para ROOT.

### Nota de discrepancia backend

El DTO permite 500 caracteres en `siteDescription`/`keywords` (`MAX.text`)
pero la entidad los define `varchar(255)`. La UI limita a 255 (manda la BD).
Valorar alinear el DTO a 255 o ampliar las columnas a 500.

### Estado verificado

- `npm run typecheck` (vue-tsc): OK.
- `npm run build` (vite): OK (chunk `general-settings-*.js` generado).
- VPS: endpoints del módulo responden 401 sin JWT (existen).

### Pendiente

- Probar en el navegador con un usuario ROOT: cargar, guardar iniciales,
  actualizar y vaciar campos nullable para confirmar el borrado (null).

---

## 2026-12-16 — Fix login 405 en VPS (Easypanel)

### Contexto

En local el login funciona; en el VPS (Easypanel) el POST a
`/api/v1/auth/login` devuelve 405. Causa raíz: `.env` está en
`.gitignore`, por lo que no llega al contexto de build de Docker, y Vite
incrusta `VITE_*` en tiempo de build. Sin `VITE_API_BASE_URL`, el bundle
usa el fallback relativo `/api/v1` (`src/utils/api.ts`), la petición va
al propio dominio del frontend y el nginx de estáticos responde 405 al POST.

### Cambios

- `Frontend/prod.Dockerfile`: añadidos `ARG VITE_API_BASE_URL` y
  `ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}` antes de `npm run build`.
  Easypanel pasa las variables de entorno del servicio como build args,
  así el valor queda incrustado en el bundle.

### Pendiente de despliegue (usuario)

1. Commit + push del cambio en `prod.Dockerfile`.
2. En Easypanel, servicio del frontend: añadir variable de entorno
   `VITE_API_BASE_URL=https://api.iot.gammaautomations.es/api/v1`
   (o la URL pública real del backend).
3. **Rebuild** (no basta restart: el valor se incrusta en build).
4. Verificar en DevTools que el POST de login va a la URL del backend
   y devuelve 200/401, no 405.
