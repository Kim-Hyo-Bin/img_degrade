(() => {
  const SCRIPT_SRC = document.currentScript?.src || '';
  const instances = new WeakMap();
  const mounting = new WeakSet();

  function markup() {
    return `
      <main class="app">
        <header class="topbar">
          <div><h1><span data-i18n="titleFirst">Image</span><br class="title-break" /><span data-i18n="titleSecond">Degrader</span></h1></div>
          <div class="actions">
            <button class="button button-secondary clear-button" type="button" aria-label="Clear image" disabled>
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14M10 10v6m4-6v6"/></svg>
              <span data-i18n="clearImage">Clear image</span>
            </button>
            <button class="button button-primary copy-button" type="button" aria-label="Copy JPEG" disabled>
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8 7V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2M5 8h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2Z"/></svg>
              <span data-i18n="copyJpeg">Copy JPEG</span>
            </button>
          </div>
        </header>
        <section class="workspace">
          <div class="drop-zone" role="group" tabindex="0">
            <input class="file-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif" hidden />
            <div class="empty-state">
              <button class="upload-button select-button" type="button">
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/></svg>
                <span data-i18n="chooseFile">Choose file</span>
              </button>
              <h2 data-i18n="uploadTitle">Drop an image here</h2>
              <span class="supported-types" data-i18n="supportedTypes">JPEG · PNG · WebP · GIF · BMP · AVIF · Max 20MB</span>
              <p class="drop-instructions"><span data-i18n="uploadHint">Drag and drop or</span> <strong>Ctrl / Cmd + V</strong></p>
            </div>
            <canvas class="preview-canvas"></canvas>
            <div class="drop-overlay"><strong data-i18n="dropHere">Drop here</strong></div>
          </div>
          <div class="controls" hidden>
            <div class="control-heading"><label data-i18n="strength">Degradation strength</label><output class="strength-output">0%</output></div>
            <input class="strength-slider" type="range" min="0" max="100" value="0" />
            <div class="range-ticks" aria-hidden="true"><span>25%</span><span>50%</span><span>75%</span></div>
            <div class="range-labels"><span data-i18n="original">Original</span><span data-i18n="strong">Strong</span></div>
            <div class="control-heading mosquito-heading"><label data-i18n="mosquitoNoise">Mosquito Noise</label><output class="mosquito-output">0%</output></div>
            <input class="mosquito-slider" type="range" min="0" max="100" value="0" aria-label="Mosquito Noise" />
            <div class="range-ticks" aria-hidden="true"><span>25%</span><span>50%</span><span>75%</span></div>
            <div class="range-labels"><span data-i18n="low">Low</span><span data-i18n="strong">Strong</span></div>
            <div class="control-heading brightness-heading"><label data-i18n="brightness">Brightness</label><output class="brightness-output">0</output></div>
            <input class="brightness-slider" type="range" min="-100" max="100" value="0" aria-label="Brightness" />
            <div class="range-ticks range-ticks-signed" aria-hidden="true"><span>-75</span><span>-25</span><span>25</span><span>75</span></div>
            <div class="range-labels"><span data-i18n="dark">Dark</span><span data-i18n="original">Original</span><span data-i18n="bright">Bright</span></div>
          </div>
        </section>
        <div class="toast" role="status" aria-live="polite"></div>
      </main>`;
  }

  async function mount(container, options = {}) {
    if (!container) throw new Error('ImageDegrader mount container is required');
    if (instances.has(container)) return instances.get(container);
    if (mounting.has(container)) return null;
    mounting.add(container);
    try {
      const shadow = container.attachShadow({ mode: 'open' });
      const scriptUrl = new URL(SCRIPT_SRC || window.location.href);
      let cssText = options.cssText || '';
      if (!cssText) {
        try {
          const cssUrl = new URL('styles.css', scriptUrl.href);
          cssText = await fetch(cssUrl, { cache: 'no-cache' }).then((response) => response.ok ? response.text() : '');
        } catch (err) {
          console.warn('ImageDegrader: failed to load stylesheet', err);
        }
      }

      const style = document.createElement('style');
      style.textContent = cssText
        .replace(':root {', ':host {')
        .replace(':root[data-theme="dark"] {', ':host(.dark) {')
        .replace('body {', ':host {')
        .replace('min-height: 100vh;', 'min-height: 0;')
        .replace(/(^|\n)\.app \{/g, '$1.app {');
      shadow.append(style);

      const template = document.createElement('template');
      template.innerHTML = markup();
      const app = template.content.firstElementChild;
      shadow.append(app);

      const i18n = window.ImageDegraderI18n;
      const processor = window.ImageDegraderProcessor;
      let lang = options.lang || container.lang || i18n.getInitial();
      const i18nInstance = i18n.createInstance(lang);
      i18nInstance.apply(app);

      const controller = window.ImageDegraderController.init(app, {
        i18n: i18nInstance,
        processor,
        widget: true
      });

      const themeMedia = window.matchMedia('(prefers-color-scheme: dark)');
      function applyTheme() { container.classList.toggle('dark', themeMedia.matches); }
      applyTheme();
      const themeListener = () => applyTheme();
      themeMedia.addEventListener('change', themeListener);

      const instance = {
        setLanguage(nextLang) { i18nInstance.setLanguage(nextLang, app); },
        destroy() {
          controller.destroy();
          themeMedia.removeEventListener('change', themeListener);
          shadow.replaceChildren();
          instances.delete(container);
        }
      };
      instances.set(container, instance);
      return instance;
    } finally {
      mounting.delete(container);
    }
  }

  window.ImageDegrader = Object.freeze({ mount, get(container) { return instances.get(container) || null; } });
})();
