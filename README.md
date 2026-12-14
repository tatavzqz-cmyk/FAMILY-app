# CACERES

App familiar de tareas diarias, menú semanal, lista de compras, tareas extra con estrellas y estadísticas.

- `index.html`: toda la app. Si `APP_CONFIG` está vacío, funciona en modo demo (datos solo en ese dispositivo).
- `supabase.js`: cliente de Supabase (supabase-js 2.119.1, UMD).
- `setup.sql`: crea la tabla `docs (path, data)` en Supabase.
- Datos: `family/config` (personas, tareas, PIN, premio), `family/menu`, `family/spent`, `done/<fecha>_<persona>`, `extras/<id>`, `compras/<id>`.
