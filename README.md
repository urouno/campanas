# Campañas

App para planear, medir y comparar campañas de anuncios. Funciona en computadora y celular, también sin internet.

- **Abrirla:** https://urouno.github.io/campanas/ (con datos inventados: https://urouno.github.io/campanas/?ejemplo)
- **Datos:** viven en una hoja de Google privada, protegida con clave. Este repositorio no contiene datos.
- **Hoja:** el programa y sus pasos están en `apps-script/`.
- **Pruebas:** `node --test tests/`. Para verla en la computadora con una hoja simulada: `node tests/servidor.mjs`.
- **Al cambiar algo:** subir el número de `CACHE` en `sw.js`.
