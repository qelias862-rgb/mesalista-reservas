# Guía para las pruebas de usabilidad con personas

Objetivo: observar a **5 personas diversas** usando MesaLista y convertir lo observado en mejoras.
Duración por sesión: 15–20 minutos. Se prueba la versión publicada o `npm run dev`.

## 1. Participantes (diversidad)

Elige perfiles distintos. Marca cuáles cubriste:

| Perfil | Por qué importa |
|---|---|
| Persona joven habituada al celular | Referencia de uso fluido en móvil |
| Persona mayor de 50 años o poco habituada a apps | Detecta textos confusos y botones pequeños |
| Persona que atiende o administra un local | Es la usuaria real del panel de administrador |
| Persona con baja visión, daltonismo o que usa teclado/lector de pantalla | Verifica accesibilidad real |
| Persona que nunca ha reservado en línea | Revela falta de guía |

Antes de empezar: explica que se prueba la aplicación, **no a la persona**, pide permiso para anotar (y grabar pantalla si aceptan) y que pueden parar cuando quieran.

## 2. Guion de tareas (no des pistas)

| # | Rol | Tarea que lees en voz alta | Éxito si… |
|---|---|---|---|
| T1 | Cliente | «Reserva una mesa para 2 personas mañana a las 20:00.» | Ve la confirmación sin ayuda |
| T2 | Cliente | «Intenta reservar un horario que veas lleno y consigue otra opción.» | Elige una alternativa sugerida |
| T3 | Cliente | «Cancela la reserva que acabas de hacer.» | Cancela desde la confirmación |
| T4 | Admin | «Registra una reserva de 6 personas hoy en la noche para la familia Quispe.» | Guarda la reserva con mesa asignada |
| T5 | Admin | «Cancela una reserva y luego deshaz la cancelación.» | Usa «Deshacer» |
| T6 | Admin | «Averigua qué día de esta semana tiene más demanda.» | Lee el calendario de demanda |

## 3. Qué anotar en cada tarea

Éxito (sí / con ayuda / no), tiempo, número de errores o dudas, comentarios textuales («pensé que…», «no entiendo…») y la expresión o duda visible.

## 4. Cuestionario SUS (al final, 10 afirmaciones, escala 1 a 5)

1. Creo que me gustaría usar este sistema con frecuencia.
2. Encontré el sistema innecesariamente complejo.
3. Pensé que el sistema era fácil de usar.
4. Creo que necesitaría ayuda de una persona con conocimientos técnicos para usarlo.
5. Encontré que las diversas funciones estaban bien integradas.
6. Pensé que había demasiada inconsistencia en el sistema.
7. Imagino que la mayoría de las personas aprendería a usarlo rápidamente.
8. Encontré el sistema muy incómodo de usar.
9. Me sentí muy seguro/a usando el sistema.
10. Necesité aprender muchas cosas antes de poder usarlo.

**Cálculo del puntaje:** en las preguntas impares resta 1 a la respuesta; en las pares calcula 5 menos la respuesta; suma las 10 cifras y multiplica por 2,5. El resultado va de 0 a 100 (68 es el promedio de referencia; 80 o más es muy bueno).

## 5. Registro

Completa `docs/registro-pruebas.csv` (se abre en Excel). Luego prioriza los problemas por **gravedad** (1 cosmético, 2 menor, 3 mayor, 4 bloqueante) y **frecuencia** (cuántas personas lo sufrieron), aplica las mejoras y vuelve a probar con 2–3 personas nuevas: eso es una iteración.
