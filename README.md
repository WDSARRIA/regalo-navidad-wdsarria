# Tarjeta Musical de Navidad 2026 · WD Studios

Web app interactiva construida en **HTML, CSS y JavaScript puro** (sin frameworks ni paso de compilación), lista para publicarse directamente en **GitHub Pages** e incrustarse en **Google Sites**.

## Características

- **Portada tipo sobre navideño** con sello dorado `WD` y botón *«Abrir regalo de Navidad»* para desbloquear el audio automáticamente en móviles y escritorio.
- **Tarjeta 3D con efecto parallax**, resplandor cálido reactivo al ritmo, partículas delicadas de nieve/destellos (con botón para pausarlas/activarlas y soporte de `prefers-reduced-motion`) y vista ampliada al hacer clic.
- **Reproductor musical completo** con las **15 canciones** organizadas en dos acetatos (`AC690003` y `AC690004`), optimizadas a **MP3 160 kbps / 44.1 kHz estéreo**:
  - Play / Pausa, Anterior / Siguiente, barra de progreso interactiva (seek), tiempo actual/duración, volumen y silencio.
  - Aleatorio, repetición (lista / canción / desactivado), avance automático y visualizador en **Web Audio API**.
- **Rutas 100 % relativas (`./`)** para funcionar en subcarpetas de GitHub Pages y dentro de `iframe`.
- **Metaetiquetas Open Graph** incluidas para una vista previa limpia al compartir el enlace por WhatsApp.

## Estructura

```text
APP_REGALO_NAVIDAD/
├── index.html
├── .nojekyll
├── .gitignore
├── README.md
├── css/
│   └── styles.css
├── js/
│   ├── app.js
│   └── playlist.js
├── assets/
│   ├── tarjeta-frente.webp    (optimizada para carga rápida)
│   └── tarjeta-frente.jpg     (fallback y vista previa Open Graph)
└── audio/
    └── 01-*.mp3 ... 15-*.mp3  (15 pistas a 160 kbps, 44.1 kHz, estéreo)
```

---

## 1. Abrirla en local

Por políticas de los navegadores (ES Modules y Web Audio API), abre la app con un servidor HTTP local:

```powershell
cd "D:\WDSARRIA ARTISTA\regalos de navidad y grabaciones\REGALO DE NAVIDAD BY WDSARRIA\APP_REGALO_NAVIDAD"
python -m http.server 5500
```

Luego entra a `http://localhost:5500`.

---

## 2. Publicarla en GitHub Pages

1. Crea un repositorio nuevo en [github.com/new](https://github.com/new) (por ejemplo, `regalo-navidad-2026`).
2. Conecta tu carpeta local y sube la rama `main`:

```powershell
cd "D:\WDSARRIA ARTISTA\regalos de navidad y grabaciones\REGALO DE NAVIDAD BY WDSARRIA\APP_REGALO_NAVIDAD"
git remote add origin https://github.com/TU-USUARIO/regalo-navidad-2026.git
git push -u origin main
```

3. En GitHub, ve a **Settings → Pages → Build and deployment**:
   - **Source:** `Deploy from a branch`
   - **Branch:** `main` / `/ (root)`
   - Haz clic en **Save**.
4. En 1–2 minutos tu tarjeta estará activa en:
   `https://TU-USUARIO.github.io/regalo-navidad-2026/`

*(El archivo vacío `.nojekyll` ya está incluido para evitar que Jekyll procese las carpetas.)*

---

## 3. Incrustarla en Google Sites

1. Abre tu sitio en Google Sites.
2. En el panel derecho elige **Insertar → Incorporar → Mediante URL**.
3. Pega la URL pública de GitHub Pages (ejemplo: `https://TU-USUARIO.github.io/regalo-navidad-2026/`).
4. Selecciona **Página completa** (o ajusta el alto del recuadro en el lienzo para que se vean cómodamente la tarjeta y el reproductor).
5. Publica el sitio.

> **Nota sobre WhatsApp (`og:image`):** Cuando ya tengas tu URL pública de GitHub Pages, puedes reemplazar `./assets/tarjeta-frente.jpg` en las etiquetas `og:image` y `twitter:image` de `index.html` por la URL completa (`https://TU-USUARIO.github.io/regalo-navidad-2026/assets/tarjeta-frente.jpg`) para asegurar que WhatsApp siempre muestre la miniatura correctamente.
