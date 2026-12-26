# Conectar la hoja

1. En la hoja de Google: **Extensiones → Apps Script**. Borra lo que haya, pega `Code.gs` y guarda.
2. **Implementar → Nueva implementación → Aplicación web.** «Ejecutar como»: tú. «Quién tiene acceso»: cualquier persona. Toca **Implementar**, autoriza el permiso y copia la dirección que termina en `/exec`.
3. Regresa a la hoja y recárgala. En el menú **Campañas → Poner o cambiar la clave**, escribe 4 números. La hoja solo guarda su huella. Cada 5 intentos fallidos bloquea nuevas conexiones: 15 minutos, 1 hora, 4 horas y luego 24.
4. Abre la app, pega la dirección y la clave.

**Leads (opcional):** en la pestaña `Ajustes`, agrega una fila con `leads:<id de la marca>` y el enlace de la hoja de seguimiento. La app solo recibe coordinador, origen, fechas y estatus; nunca teléfonos ni nombres.

**Si cambia `Code.gs`:** pégalo de nuevo y ve a Implementar → Gestionar implementaciones → lápiz → Nueva versión → Implementar.
