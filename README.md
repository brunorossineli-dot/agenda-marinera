# Agenda Marinera

App web (PWA) para iPhone con el horario de la Academia de Dulce Mía Zevallos.
Lee en vivo el Google Sheet a través de una aplicación web de Apps Script (`Code.gs`).

- Abrir en Safari → Compartir → "Agregar a pantalla de inicio".
- La URL del Apps Script va en `config.js`.
- **PDFs**: pestaña PDFs, arma el PDF de cada alumno en el momento (`pdf.js`, jsPDF).
- **Editar**: pestaña Editar, con PIN. Cambia clases (pestañas de mes) y alumnos/planes (pestaña Alumnos) directo en el Sheet.
  El PIN está en la primera línea de `Code.gs` (`EDIT_PIN`).

## Activar la edición (una vez, desde la compu)
1. Abrir el Sheet → Extensiones → Apps Script.
2. Reemplazar todo el código por el de `Code.gs` y cambiar `EDIT_PIN`.
3. Implementar → Administrar implementaciones → lápiz → Versión: "Nueva versión" → Implementar.
   La URL no cambia.
