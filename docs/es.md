# Komoot

Lleva a Gladys tus rutas a pie, en bici y de carrera de [Komoot](https://www.komoot.com): tu última ruta registrada, la distancia de la semana, del mes y del año, escenas que reaccionan a una ruta nueva y un widget para el panel.

## Instalación

1. En Gladys, abre **Integraciones** y luego la tienda de integraciones externas.
2. Busca **Komoot** y haz clic en **Instalar**.
3. Espera a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abre la pestaña **Configuración** de la integración:

- **Correo electrónico** y **Contraseña**: los de tu inicio de sesión en Komoot. Si inicias sesión con Google, Apple o Facebook, define primero una contraseña de Komoot en los [ajustes de tu cuenta](https://account.komoot.com/account/details).
- **Intervalo de actualización**: cada cuánto se leen tus rutas, en segundos (15 minutos por defecto, 5 minutos como mínimo).

Guarda y haz clic en **Probar la conexión**: la integración responde con tu nombre de Komoot y tus totales del año. El estado de conexión te avisa si Komoot rechaza la contraseña o no responde.

La integración solo **lee** tus rutas: nunca modifica nada en tu cuenta de Komoot. Tu contraseña se queda en la configuración de Gladys y solo se envía a Komoot.

## El dispositivo Komoot

Abre **Descubrir** en la integración y añade el dispositivo **Komoot – tu nombre**. Sus sensores:

| Sensor                        | Unidad |
| ----------------------------- | ------ |
| Última ruta (nombre)          | texto  |
| Distancia de la última ruta   | km     |
| Duración de la última ruta    | min    |
| Desnivel positivo última ruta | m      |
| Velocidad media última ruta   | km/h   |
| Distancia esta semana         | km     |
| Distancia este mes            | km     |
| Distancia este año            | km     |
| Rutas este año                | —      |
| Desnivel positivo este año    | m      |
| Tiempo en ruta este año       | h      |

Solo las rutas **registradas** cuentan en los totales. La semana empieza el lunes; semana, mes y año siguen la zona horaria del contenedor (UTC salvo que se defina la variable `TZ`).

## Escenas y paneles

**Disparadores**

- **Nueva ruta de Komoot registrada**: apareció en Komoot una ruta a pie, en bici o de carrera que registraste. Filtro por actividad (senderismo, correr, ciclismo, BTT, ciclismo de ruta, deporte invernal, otro). Variables: nombre, deporte de Komoot, distancia, duración, desnivel positivo, velocidad media, fecha y enlace de la ruta.
- **Nueva ruta de Komoot planificada**: se planificó o guardó una ruta en Komoot, con el mismo filtro y las mismas variables.

Las rutas que ya están en tu cuenta al instalar la integración no disparan nada; una ruta registrada mientras Gladys estaba detenido dispara en el siguiente arranque.

**Acciones**

- **Actualizar las rutas de Komoot**: lee Komoot ahora. Salidas: número de rutas nuevas, nombre y distancia de la última ruta, distancia de la semana y del año.
- **Obtener la última ruta de Komoot**: detalles de la última ruta registrada, de cualquier actividad o de una sola. La salida `found` indica si hay una.
- **Obtener las estadísticas de Komoot**: rutas, distancia, tiempo y desnivel de la semana, el mes o el año en curso, para todas las actividades o una.

Ejemplo: cada domingo a las 20 h, _Obtener las estadísticas de Komoot_ (semana) y luego enviar un mensaje con sus salidas `distance_km` y `elevation_up`.

**Widget**

El widget **Actividad de Komoot** muestra la distancia de la semana y del año, el número de rutas y el desnivel del año, tus cinco últimas rutas (se abren en komoot.com) y un botón **Actualizar**.

## Conviene saber

Komoot no tiene API pública para los datos personales: la integración usa la API de las aplicaciones de Komoot, como las herramientas de Komoot de código abierto. Si Komoot la cambia, la integración puede dejar de funcionar hasta una actualización.

## Ayuda

¿Una pregunta o un problema? Pregunta en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abre una issue en el [repositorio de GitHub](https://github.com/prohand/gladys-komoot/issues).
