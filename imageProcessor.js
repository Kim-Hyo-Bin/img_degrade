window.ImageDegraderProcessor = (() => {
  const MAX_SIZE = 20 * 1024 * 1024;
  const PIXEL_LIMIT = 16_777_216;
  const DIMENSION_LIMIT = 8192;

  async function validateRasterFile(file) {
    if (!file || file.size > MAX_SIZE) return false;
    const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const ascii = String.fromCharCode(...bytes);

    return (
      (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) ||
      (bytes[0] === 0x89 && ascii.startsWith('PNG', 1)) ||
      ascii.startsWith('GIF87a') || ascii.startsWith('GIF89a') ||
      ascii.startsWith('BM') ||
      (ascii.startsWith('RIFF') && ascii.slice(8, 12) === 'WEBP') ||
      (ascii.slice(4, 8) === 'ftyp' && (ascii.includes('avif') || ascii.includes('avis')))
    );
  }

  function loadHtmlImage(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = url;
    });
  }

  async function decode(file) {
    if ('createImageBitmap' in window) {
      try {
        return await createImageBitmap(file, { imageOrientation: 'from-image' });
      } catch (_) {}
    }
    const url = URL.createObjectURL(file);
    try { return await loadHtmlImage(url); } finally { URL.revokeObjectURL(url); }
  }

  async function createSource(file) {
    const image = await decode(file);
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    if (!width || !height) throw new Error('Invalid dimensions');

    const scale = Math.min(
      1,
      Math.sqrt(PIXEL_LIMIT / (width * height)),
      DIMENSION_LIMIT / width,
      DIMENSION_LIMIT / height
    );

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Canvas context unavailable');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    if (typeof image.close === 'function') image.close();
    return canvas;
  }

  function applyColorDegradation(data, eased) {
    const saturation = 1 - eased * 0.78;
    const contrast = 1 - eased * 0.38;
    const quantization = 4 + Math.round(eased * 28);
    const noiseAmount = (0.34 + eased * 1.08) * 255;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
      let outR = luminance + (r - luminance) * saturation;
      let outG = luminance + (g - luminance) * saturation;
      let outB = luminance + (b - luminance) * saturation;

      outR = (outR - 128) * contrast + 128;
      outG = (outG - 128) * contrast + 128;
      outB = (outB - 128) * contrast + 128;
      outR = Math.round(outR / quantization) * quantization;
      outG = Math.round(outG / quantization) * quantization;
      outB = Math.round(outB / quantization) * quantization;

      const noise = (Math.random() - 0.5) * noiseAmount;
      data[i] = Math.max(0, Math.min(255, outR + noise));
      data[i + 1] = Math.max(0, Math.min(255, outG + noise));
      data[i + 2] = Math.max(0, Math.min(255, outB + noise * 0.7));
    }
  }

  function applyMosquitoNoise(data, width, height, rawStrength) {
    const normalized = Math.min(1, rawStrength / 100);
    if (normalized <= 0) return;

    const threshold = 90 - normalized * 58;
    const noiseAmount = 8 + normalized * 38;

    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const index = (y * width + x) * 4;
        const left = index - 4;
        const top = index - width * 4;
        const edge =
          Math.abs(data[index] - data[left]) +
          Math.abs(data[index + 1] - data[left + 1]) +
          Math.abs(data[index + 2] - data[left + 2]) +
          Math.abs(data[index] - data[top]) +
          Math.abs(data[index + 1] - data[top + 1]) +
          Math.abs(data[index + 2] - data[top + 2]);

        if (edge > threshold && Math.random() < 0.16 + normalized * 0.54) {
          const noise = (Math.random() - 0.5) * noiseAmount;
          data[index] = Math.max(0, Math.min(255, data[index] + noise));
          data[index + 1] = Math.max(0, Math.min(255, data[index + 1] + noise * 0.75));
          data[index + 2] = Math.max(0, Math.min(255, data[index + 2] - noise * 0.35));
        }
      }
    }
  }

  function applyBrightness(data, rawBrightness) {
    const normalized = Math.max(-1, Math.min(1, rawBrightness / 100));
    if (normalized === 0) return;

    const amount = normalized * 68;

    for (let i = 0; i < data.length; i += 4) {
      data[i] = Math.max(0, Math.min(255, data[i] + amount));
      data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + amount));
      data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + amount));
    }
  }

  function render(outputCanvas, sourceCanvas, rawStrength, rawMosquito = 0, rawBrightness = 0) {
    const normalized = Math.min(1, rawStrength / 100);
    const value = normalized * 0.78;
    const eased = value * value * (3 - 2 * value);

    const lowWidth = Math.max(16, Math.round(sourceCanvas.width * (1 - eased * 0.72)));
    const lowHeight = Math.max(16, Math.round(sourceCanvas.height * (1 - eased * 0.72)));

    const lowCanvas = document.createElement('canvas');
    lowCanvas.width = lowWidth;
    lowCanvas.height = lowHeight;
    const lowContext = lowCanvas.getContext('2d', { alpha: false });
    lowContext.imageSmoothingEnabled = true;
    lowContext.imageSmoothingQuality = 'low';
    lowContext.filter = `blur(${eased * 2.8}px)`;
    lowContext.drawImage(sourceCanvas, 0, 0, lowWidth, lowHeight);
    lowContext.filter = 'none';

    if (eased > 0.12 || rawMosquito > 0 || rawBrightness !== 0) {
      const imageData = lowContext.getImageData(0, 0, lowWidth, lowHeight);
      const data = imageData.data;
      if (eased > 0.12) applyColorDegradation(data, eased);
      if (rawMosquito > 0) applyMosquitoNoise(data, lowWidth, lowHeight, rawMosquito);
      if (rawBrightness !== 0) applyBrightness(data, rawBrightness);
      lowContext.putImageData(imageData, 0, 0);
    }

    outputCanvas.width = sourceCanvas.width;
    outputCanvas.height = sourceCanvas.height;
    const outputContext = outputCanvas.getContext('2d', { alpha: false });
    outputContext.imageSmoothingEnabled = eased < 0.55;
    outputContext.imageSmoothingQuality = 'low';
    outputContext.clearRect(0, 0, outputCanvas.width, outputCanvas.height);
    outputContext.drawImage(lowCanvas, 0, 0, outputCanvas.width, outputCanvas.height);
    lowCanvas.width = 0;
    lowCanvas.height = 0;
  }

  return { MAX_SIZE, validateRasterFile, createSource, render };
})();
