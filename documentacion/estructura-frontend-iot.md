# Estructura del proyecto Frontend IoT

Vue 3 + TypeScript + Vite + plantilla Vuexy · Octubre 2026

## 1. Resumen y stack

El frontend consume la API NestJS del proyecto IoT (prefijo `/api/v1`) y muestra en tiempo real el estado de los dispositivos conectados a EMQX.

| Capa | Tecnología |
|---|---|
| Framework | Vue 3 (Composition API, `<script setup lang="ts">`) |
| Lenguaje | TypeScript en modo estricto |
| Build | Vite |
| UI | Vuexy (basada en Vuetify) |
| Estado | Pinia |
| Rutas | Las que traiga la plantilla (en Vuexy, enrutado por archivos en `src/pages`) |
| HTTP | Cliente basado en `fetch`/`ofetch` con interceptores de token |
| Tiempo real | `socket.io-client` (el backend ya usa `@nestjs/websockets` con Socket.IO) |
| Node | 24 |

La estructura exacta de carpetas de Vuexy cambia ligeramente entre versiones. Antes de mover nada, compara este documento con la plantilla que hayas descargado.

## 2. Árbol de carpetas

```
iot-frontend/
├── public/                      # Estáticos (favicon, logos)
├── src/
│   ├── @core/                   # Núcleo de Vuexy. No modificar
│   ├── @layouts/                # Layouts base de Vuexy. No modificar
│   ├── assets/                  # Imágenes, estilos y fuentes propios
│   ├── components/              # Componentes globales reutilizables
│   ├── composables/             # Lógica reutilizable (useAuth, useSocket...)
│   ├── layouts/                 # Layouts de la app (default, blank)
│   ├── navigation/              # Menú lateral y menú superior
│   ├── pages/                   # Páginas = rutas (enrutado por archivos)
│   │   ├── login.vue
│   │   ├── dashboard/
│   │   ├── devices/
│   │   ├── tasks/
│   │   ├── users/
│   │   └── settings/
│   ├── plugins/                 # Router, Vuetify, Pinia, iconos, ACL
│   ├── services/                # Llamadas a la API, una por módulo
│   │   ├── api.ts               # Cliente base (URL, token, errores)
│   │   ├── auth.service.ts
│   │   ├── devices.service.ts
│   │   ├── tasks.service.ts
│   │   ├── users.service.ts
│   │   └── settings.service.ts
│   ├── stores/                  # Stores de Pinia
│   │   ├── auth.store.ts
│   │   ├── devices.store.ts
│   │   └── tasks.store.ts
│   ├── types/                   # Interfaces y enums compartidos
│   │   ├── auth.ts
│   │   ├── device.ts
│   │   ├── task.ts
│   │   └── user.ts
│   ├── utils/                   # Helpers (fechas, formateo, validadores)
│   ├── views/                   # Componentes grandes de cada página
│   │   ├── devices/
│   │   └── tasks/
│   ├── App.vue
│   └── main.ts
├── .env                         # Variables comunes
├── .env.development
├── .env.production
├── index.html
├── tsconfig.json
├── vite.config.ts
└── package.json
```

## 3. Qué va en cada carpeta

**`pages/`** solo define la ruta y compone componentes. La lógica pesada vive en `views/`, `composables/` y `stores/`. Así las páginas se mantienen cortas.

**`views/`** agrupa los componentes grandes de cada módulo, por ejemplo la tabla de dispositivos, el formulario de alta o el selector de días del cron de las tareas.

**`services/`** es la única capa que habla con la API. Los componentes no llaman a `fetch` directamente, llaman a un servicio. Si cambia un endpoint, se corrige en un solo sitio.

**`stores/`** guarda el estado compartido: usuario autenticado, lista de dispositivos y su estado en línea.

**`types/`** replica los DTO y entidades del backend (`DeviceDto`, `UserDto`, `UpdateDeviceDto`...). Mantenerlos alineados evita errores de campos mal escritos.

**`@core/` y `@layouts/`** son de Vuexy. Si los modificas, las actualizaciones de la plantilla se vuelven dolorosas. Personaliza desde `layouts/`, `plugins/` y `assets/`.

## 4. Módulos del dominio

Cada módulo del backend tiene su equivalente en el frontend:

| Módulo | Páginas | Datos principales |
|---|---|---|
| Autenticación | `login` | Token, usuario, nivel de acceso |
| Usuarios | `users/` (lista, alta, edición) | `username`, `userAccess`, `isSuperuser` |
| Dispositivos | `devices/` (lista, alta, detalle) | `deviceName`, `deviceSerial`, `deviceType`, `deviceOnline`, `deviceStatus`, `deviceLastseen` |
| Tareas | `tasks/` (lista, alta, edición) | Días, hora (genera la expresión cron), dispositivo asociado |
| Configuración | `settings/` | Datos de `general_settings` (host y puerto de EMQX, claves de API, token de Telegram) |

Un detalle importante de dispositivos: `deviceStatus` indica si el dispositivo está habilitado en el sistema, y `deviceOnline` indica si está conectado ahora mismo por MQTT. La interfaz debe mostrarlos como dos indicadores distintos.

## 5. Comunicación con el backend

### 5.1 Cliente HTTP

`services/api.ts` centraliza la URL base, la cabecera `Authorization` y el tratamiento de errores:

- La URL base sale de `VITE_API_URL` (por ejemplo `https://api.iot.gammaautomations.es/api/v1`).
- Un interceptor añade el token en cada petición.
- Un interceptor de respuesta lleva al login si la API devuelve 401.
- Los errores de validación del backend (400) devuelven un array `message`, y la interfaz los muestra bajo cada campo.

### 5.2 Autenticación y permisos

El backend distingue niveles de acceso (`ADMIN` y `ROOT`). Vuexy incluye CASL para controlar permisos. Se recomienda:

- Guardar el token y el nivel de acceso en `auth.store.ts`.
- Definir las reglas CASL a partir de `userAccess`: `ROOT` ve todo, `ADMIN` solo sus propios dispositivos y tareas.
- Proteger las rutas con guardas de navegación.

El backend ya filtra por usuario en las consultas, así que los permisos del frontend son comodidad de interfaz, no seguridad. La seguridad real está en la API.

### 5.3 Tiempo real

El estado `deviceOnline` cambia cuando llegan mensajes `/status` desde EMQX. Para no depender de recargas:

- `composables/useSocket.ts` abre la conexión Socket.IO una vez, tras el login.
- Escucha los eventos de estado de dispositivo y actualiza `devices.store.ts`.
- Se cierra al hacer logout.

Los nombres de eventos y el formato de los mensajes dependen de lo que emita el gateway de websockets del backend. Defínelos allí primero y copia el contrato a `types/`.

## 6. Variables de entorno

```
VITE_API_URL=https://api.iot.gammaautomations.es/api/v1
VITE_WS_URL=https://api.iot.gammaautomations.es
VITE_APP_TITLE=IoT Gamma Automations
```

En Vite solo las variables con prefijo `VITE_` llegan al código del navegador. Nunca pongas ahí claves de EMQX ni secretos: cualquier usuario puede leerlas.

## 7. Convenciones

- Componentes en `PascalCase`, composables con prefijo `use`, stores con sufijo `.store.ts`.
- Imports con alias `@` hacia `src/` (Vuexy ya lo configura).
- Un tipo por concepto, y los DTO del backend como fuente de verdad.
- Mensajes de validación y textos de interfaz en un solo idioma. Si piensas ofrecer varios, añade `vue-i18n` desde el principio.
- ESLint y Prettier con la configuración que trae la plantilla.

## 8. Despliegue en Easypanel

El frontend es un sitio estático tras `vite build`. Hay dos formas habituales:

- **Nixpacks desde GitHub:** `npm run build` genera `dist/` y Nixpacks lo sirve con Caddy. Pide Node 24 con `NIXPACKS_NODE_VERSION=24` si la versión de Nixpacks de tu Easypanel lo soporta.
- **Dockerfile:** build con `node:24-alpine` y servir `dist/` con `nginx:alpine`. Es la opción más predecible.

En ambos casos configura un dominio propio (por ejemplo `app.iot.gammaautomations.es`) y añádelo a la configuración CORS del backend.

## 9. Orden de trabajo recomendado

1. Crear el proyecto desde la plantilla Vuexy (versión TypeScript) y comprobar que arranca con Node 24.
2. Limpiar las páginas y datos de demostración que no se usen.
3. Montar `api.ts`, el login y el store de autenticación.
4. Módulo de dispositivos (lista y alta), el más importante.
5. Conectar Socket.IO para el estado en línea.
6. Módulos de tareas, usuarios y configuración.
7. Reglas de permisos con CASL y despliegue.
