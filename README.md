# MesaLista · Reservas de mesas en tiempo real

Aplicación web para gestionar las reservas de un restaurante (demo: **Sabor Andino**). Centraliza las reservas, evita cruces de horario y duplicados, muestra un calendario interactivo con la demanda de cada día y funciona en móvil y escritorio para dos roles: **Cliente** y **Administrador**. Los cambios llegan a todos los usuarios **en tiempo real**.

Proyecto de IDAT (evaluación final) · desarrollo individual · React 18 + JSX + Hooks.

- Prototipo en Figma: https://www.figma.com/design/LB2XSCtwreiJq6QdF1wyT0/MesaLista-%E2%80%93-Wireframes-y-prototipo-interactivo?node-id=5-2&t=rgJzgaBZfc4l40ER-1
- Repositorio: https://github.com/qelias862-rgb/mesalista-reservas

## Requisitos

Node.js 18 o superior (recomendado 20/22) y npm.

## Instalación y ejecución

```bash
npm install
npm run dev          # http://localhost:5173  (modo local, sin servidor)
```

### Modo servidor con tiempo real (opcional)

```bash
npm run server       # API en http://localhost:3001 (REST + Server-Sent Events)
```

Luego, en `public/config.js`, escribe `window.MESALISTA_API = 'http://localhost:3001';` y recarga la app. Abre la vista **Cliente** en un navegador y **Administrador** en otro: cada reserva aparece en el panel al instante, resaltada unos segundos. Sin esa línea la app usa el modo local (una API simulada sobre `localStorage` que sincroniza las pestañas con `BroadcastChannel`). El indicador **En vivo** del encabezado muestra el estado de la conexión.

## Acceso del administrador y privacidad

La vista **Administrador** pide **usuario y contraseña**; la vista **Cliente** es pública.

| Modo | Usuario y contraseña | Qué protege |
|---|---|---|
| Servidor (`npm run server`) | Los de las variables `ADMIN_USER` y `ADMIN_PASSWORD` (si no las defines, usa los de demostración y avisa en consola) | **Protección real**: el servidor entrega un token temporal (8 h) al iniciar sesión. Cancelar, completar, reiniciar o borrar reservas exige ese token. |
| Local (sin servidor) | Demostración: usuario `admin` y contraseña `mesalista2026` | **Solo demostración**: los datos viven en el `localStorage` del navegador, así que quien abra las herramientas del navegador puede leerlos. |

En modo servidor, un visitante solo recibe la **ocupación** (fecha, hora, mesa y estado), sin nombres ni teléfonos, y puede cancelar únicamente la reserva que acaba de crear, con una clave secreta que recibe en ese momento. Si el usuario o la contraseña fallan, el mensaje no dice cuál de los dos. El inicio de sesión se bloquea 1 minuto tras 5 intentos fallidos.

Para definir tus propios datos de acceso (PowerShell):

```powershell
$env:ADMIN_USER='tu_usuario'; $env:ADMIN_PASSWORD='tu_clave'; npm run server
```

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run build` / `npm run preview` | Compila a `dist/` y lo sirve en http://localhost:4173 |
| `npm run lint` | ESLint (React, Hooks y PropTypes obligatorios) sobre `src` y `server` |
| `npm test` | Pruebas con **Jest + Testing Library** (101 pruebas) |
| `npm run test:coverage` | Pruebas con informe de cobertura (umbrales mínimos en `jest.config.cjs`) |
| `npm run ci` | Lo mismo que ejecuta la integración continua: lint + cobertura + build |

## Novedades de la versión final (interacciones avanzadas)

- **Tiempo real:** servidor Node con Server-Sent Events y adaptador local; el estado se sincroniza sin recargar.
- **Estado con `useReducer`** (`src/reducers`) + `Context` (`src/context`).
- **Actualización optimista con reversión:** la reserva aparece al instante («pendiente») y se confirma o se revierte según la respuesta de la API.
- **Deshacer:** al cancelar o completar una reserva aparece un aviso con «Deshacer»; la API comprueba que la mesa siga libre.
- **Estados de carga y error:** esqueletos de carga, botón con indicador «Guardando…», errores con «Reintentar».
- **Atajos de teclado** del administrador: `N` nueva reserva, `T` hoy, `[` y `]` día anterior/siguiente.
- **Resaltado de reservas que llegan en vivo** (se apaga solo y respeta `prefers-reduced-motion`).
- **Monitoreo continuo:** Core Web Vitals y errores se registran en la sesión y se muestran en el panel «Rendimiento y errores»; `window.MESALISTA_METRICS_URL` permite enviarlos a un endpoint con `sendBeacon`. Un `ErrorBoundary` evita pantallas en blanco.

## Estructura

```
server/                 API REST + SSE (Node puro) y sus pruebas
src/
  constants/            reglas, mesas, estados
  utils/                lógica pura de reservas y fechas (compartida con el servidor)
  reducers/             reservationsReducer (useReducer)
  services/             adaptadores: localAdapter (simulado) y httpAdapter (servidor)
  context/              ReservationsContext (estado + API), ToastContext (avisos con «Deshacer»)
  hooks/                useNow, useLocalStorage, useHotkeys
  monitoring/           Web Vitals y registro de errores
  components/(ui)/      Calendar, TimeSlotPicker, ReservationForm, AvailabilityGrid, ... y base reutilizable
  views/                AdminView, ClientView (React.lazy)
docs/                   guía y registro de pruebas de usabilidad (SUS)
.github/workflows/      CI (lint, pruebas, build, Lighthouse) y despliegue a GitHub Pages
```

## Reglas de negocio (`src/utils/reservationUtils.js`)

- Horario 12:00–23:00 en bloques de 30 min; duraciones de 1 a 2 h 30 min; hasta 10 personas; hasta 90 días de anticipación; 30 min mínimos de anticipación.
- Una mesa no admite reservas que se solapen, con **15 min de limpieza**; solo las reservas confirmadas bloquean mesa.
- Asignación automática de la mesa más ajustada (10 mesas de 2, 4, 6 y 10 personas; salón y terraza).
- Un mismo teléfono no puede repetir reserva a la misma fecha y hora.
- La misma validación corre en el navegador (respuesta inmediata) y en el servidor (autoridad final ante carreras entre usuarios).

## Hooks usados

`useState`, `useEffect` (carga, suscripción en tiempo real con limpieza, temporizadores, foco), `useReducer`, `useContext`, `useMemo`, `useCallback`, `useRef`, `useId`, `useDeferredValue`, `useSyncExternalStore`, más `React.memo`, `React.lazy`/`Suspense` y hooks propios.

## Pruebas y CI/CD

- Pruebas unitarias (reglas de negocio, reducer, adaptadores, monitoreo), de componentes y de integración (vista del administrador, proveedor con la API) y de la API real levantada en un puerto temporal.
- `.github/workflows/ci.yml`: en cada *push* y *pull request* ejecuta lint, pruebas con cobertura y build en Node 20 y 22, y una auditoría Lighthouse (`lighthouserc.json`) con umbral de accesibilidad.
- `.github/workflows/deploy.yml`: al hacer *push* a `main` publica `dist/` en GitHub Pages (activar Pages ▸ «GitHub Actions» en la configuración del repositorio).
- `.github/dependabot.yml`: actualizaciones semanales de dependencias.

## Pruebas de usabilidad

Ver `docs/guia-pruebas-usabilidad.md` (perfiles diversos, guion de tareas, cuestionario SUS) y `docs/registro-pruebas.csv`.

## Autor

Quispe Díaz, Elias Josué · IDAT · Desarrollo de Front-end y Back-end

## App

Aplicación publicada: https://qelias862-rgb.github.io/mesalista-reservas/