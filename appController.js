window.ImageDegraderController = (() => {
  function init(root, options = {}) {
    const i18n = options.i18n;
    const processor = options.processor;
    const widget = Boolean(options.widget);

    const byClass = (name) => root.querySelector(`.${name}`);
    const pick = (id, className) => (widget ? byClass(className) : root.querySelector(`#${id}`));

    const fileInput = pick('fileInput', 'file-input');
    const selectButton = pick('selectButton', 'select-button');
    const dropZone = pick('dropZone', 'drop-zone');
    const emptyState = pick('emptyState', 'empty-state');
    const canvas = pick('previewCanvas', 'preview-canvas');
    const controls = pick('controls', 'controls');
    const slider = pick('degradeSlider', 'strength-slider');
    const sliderOutput = widget ? byClass('strength-output') : root.querySelector('#valueOutput');
    const copyButton = pick('copyButton', 'copy-button');
    const clearButton = pick('clearButton', 'clear-button');
    const toast = pick('toast', 'toast');
    const mosquito = pick('mosquitoSlider', 'mosquito-slider');
    const mosquitoOutput = widget ? byClass('mosquito-output') : root.querySelector('#mosquitoOutput');
    const brightness = pick('brightnessSlider', 'brightness-slider');
    const brightnessOutput = widget ? byClass('brightness-output') : root.querySelector('#brightnessOutput');

    let sourceCanvas = null;
    let renderFrame = null;
    let loadRequest = 0;
    const listenerAbort = new AbortController();
    const { signal } = listenerAbort;

    function showToast(key) {
      toast.textContent = i18n.t(key);
      toast.classList.add('show');
      clearTimeout(showToast.timer);
      showToast.timer = setTimeout(() => toast.classList.remove('show'), 2200);
    }

    function updateSlider(effectSlider, effectOutput) {
      const value = Number(effectSlider.value);
      const min = Number(effectSlider.min);
      const max = Number(effectSlider.max);
      const position = ((value - min) / (max - min)) * 100;
      const suffix = effectSlider === brightness ? '' : '%';
      effectOutput.value = `${value}${suffix}`;
      effectOutput.textContent = `${value}${suffix}`;
      effectSlider.setAttribute('aria-valuetext', `${value}${suffix}`);
      effectSlider.style.background = `linear-gradient(to right, var(--accent) 0%, var(--accent) ${position}%, var(--border) ${position}%, var(--border) 100%)`;
    }

    function updateSliders() {
      updateSlider(slider, sliderOutput);
      updateSlider(mosquito, mosquitoOutput);
      updateSlider(brightness, brightnessOutput);
    }

    function scheduleRender() {
      if (!sourceCanvas) return;
      updateSliders();
      if (renderFrame) cancelAnimationFrame(renderFrame);
      renderFrame = requestAnimationFrame(() => {
        processor.render(canvas, sourceCanvas, Number(slider.value), Number(mosquito.value), Number(brightness.value));
        renderFrame = null;
      });
    }

    async function loadFile(file) {
      if (!file) return;
      const request = ++loadRequest;
      if (file.size > processor.MAX_SIZE) return showToast('tooLarge');
      if (!(await processor.validateRasterFile(file))) return showToast('invalidFile');
      if (request !== loadRequest) return;

      try {
        const nextSource = await processor.createSource(file);
        if (request !== loadRequest) return;
        if (renderFrame) cancelAnimationFrame(renderFrame);
        renderFrame = null;
        sourceCanvas = nextSource;
        slider.value = '0';
        mosquito.value = '0';
        brightness.value = '0';
        updateSliders();
        emptyState.style.display = 'none';
        canvas.style.display = 'block';
        controls.hidden = false;
        copyButton.disabled = false;
        clearButton.disabled = false;
        processor.render(canvas, sourceCanvas, 0);
        showToast('ready');
      } catch (_) {
        if (request !== loadRequest) return;
        showToast('decodeError');
      }
    }

    async function pngFallback(blob) {
      const bitmap = await createImageBitmap(blob);
      const temp = document.createElement('canvas');
      temp.width = bitmap.width;
      temp.height = bitmap.height;
      temp.getContext('2d').drawImage(bitmap, 0, 0);
      bitmap.close();
      return new Promise((resolve) => temp.toBlob(resolve, 'image/png'));
    }

    async function copyOrDownloadBlob(blob) {
      try {
        if (!navigator.clipboard || !window.ClipboardItem) throw new Error('unsupported');
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/jpeg': blob })]);
          showToast('jpegCopied');
        } catch (_) {
          const pngBlob = await pngFallback(blob);
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
          showToast('pngCopied');
        }
      } catch (_) {
        const anchor = document.createElement('a');
        anchor.href = URL.createObjectURL(blob);
        anchor.download = 'degraded-image.jpg';
        anchor.click();
        setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
        showToast('downloadFallback');
      }
    }

    selectButton.addEventListener('click', (event) => {
      event.stopPropagation();
      fileInput.click();
    }, { signal });

    fileInput.addEventListener('change', () => {
      if (fileInput.files[0]) loadFile(fileInput.files[0]);
      fileInput.value = '';
    }, { signal });

    ['dragenter', 'dragover'].forEach((name) => {
      dropZone.addEventListener(name, (event) => {
        event.preventDefault();
        dropZone.classList.add('dragging');
      }, { signal });
    });

    ['dragleave', 'drop'].forEach((name) => {
      dropZone.addEventListener(name, (event) => {
        event.preventDefault();
        dropZone.classList.remove('dragging');
      }, { signal });
    });

    dropZone.addEventListener('drop', (event) => {
      if (event.dataTransfer?.files[0]) loadFile(event.dataTransfer.files[0]);
    }, { signal });

    const pasteTarget = widget ? root : document;

    pasteTarget.addEventListener('paste', (event) => {
      if (!event.clipboardData?.items) return;
      const item = [...event.clipboardData.items].find((entry) => entry.type.startsWith('image/'));
      if (!item) return;
      event.preventDefault();
      const file = item.getAsFile();
      if (file) loadFile(file);
    }, { signal });

    slider.addEventListener('input', scheduleRender, { signal });
    mosquito.addEventListener('input', scheduleRender, { signal });
    brightness.addEventListener('input', scheduleRender, { signal });

    clearButton.addEventListener('click', () => {
      loadRequest += 1;
      if (renderFrame) cancelAnimationFrame(renderFrame);
      renderFrame = null;
      sourceCanvas = null;
      fileInput.value = '';
      canvas.style.display = 'none';
      canvas.width = 1;
      canvas.height = 1;
      emptyState.style.display = 'flex';
      controls.hidden = true;
      slider.value = '0';
      mosquito.value = '0';
      brightness.value = '0';
      updateSliders();
      copyButton.disabled = true;
      clearButton.disabled = true;
      showToast('cleared');
    }, { signal });

    copyButton.addEventListener('click', () => {
      if (!sourceCanvas) return;
      const value = Math.min(1, Number(slider.value) / 100);
      const jpegQuality = Math.max(0.12, 1 - value * 0.78 * 0.94);

      canvas.toBlob((blob) => {
        if (!blob) return showToast('jpegFailed');
        copyOrDownloadBlob(blob);
      }, 'image/jpeg', jpegQuality);
    }, { signal });

    updateSliders();

    return {
      loadFile,
      destroy() {
        listenerAbort.abort();
        if (renderFrame) cancelAnimationFrame(renderFrame);
        loadRequest += 1;
        sourceCanvas = null;
      }
    };
  }

  return { init };
})();
