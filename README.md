# Image Degrader

A standalone vanilla JavaScript image degradation tool. It previews an image and progressively reduces quality before copying or downloading the resulting JPEG.

## Features

- Uploads images up to 20 MB
- Adds images with file selection, drag and drop, or `Ctrl+V` / `Cmd+V`
- Replaces the current image with another upload
- Previews the original and degraded image
- Adjusts degradation strength, mosquito noise, and brightness
- Copies the result as JPEG or PNG, or downloads JPEG when clipboard image copying is unavailable
- Supports Korean and English without an in-app language switch
- Uses a responsive, mobile-friendly layout for embedded and standalone use

## Use

1. Open `index.html` in a browser.
2. Choose an image file, drag an image into the upload area, or paste an image from the clipboard.
3. Adjust the effect sliders.
4. Select **Copy JPEG** to copy the result. If image clipboard writing is unavailable, the JPEG is downloaded instead.

## Language behavior

The widget does not expose a language switch button. Language is configured by the widget instance or by the host application.

- Set the widget's `lang="ko"` attribute to use Korean.
- Set `lang="en"` to use English.
- If no widget language is configured, the browser locale is used. Korean browser locales use Korean; other locales use English.

Avoid changing the host page's `<html lang>`, document title, or global styles when embedding the widget. The widget should be isolated from host-page styles and scripts.

## Widget embedding

The widget is intended to be mounted in a host-provided container rather than loaded in an iframe.

```html
<section
  id="image-degrader-widget"
  lang="ko"
  style="display:block; width:100%; max-width:1120px; min-width:280px;"
></section>

<script src="https://example.com/widget/i18n.js"></script>
<script src="https://example.com/widget/imageProcessor.js"></script>
<script src="https://example.com/widget/appController.js"></script>
<script src="https://example.com/widget/widget.js"></script>
<script>
  (async () => {
    const widget = await ImageDegrader.mount(
      document.querySelector('#image-degrader-widget'),
      { lang: 'ko' }
    );
  })();
</script>
```

Ensure the widget container provides at least **280 pixels of horizontal width**. This is the recommended minimum size for a usable mobile layout.

The `mount()` method accepts `lang` and optional `cssText`. Use `cssText` when the host page cannot allow cross-origin stylesheet fetching:

```javascript
(async () => {
  const widget = await ImageDegrader.mount(container, {
    lang: 'ko',
    cssText: await fetch('/image-degrader/styles.css').then(response => response.text())
  });

  widget?.setLanguage('en');
  widget?.destroy();
})();
```

On screens below 760 pixels:

- The title and action buttons remain on the same header row.
- Clear and Copy are fixed at `44 × 44` pixels.
- Button text is hidden in favor of icons, while accessible labels remain available.

### Widget isolation requirements

Because this project is delivered as a widget, the implementation should not use host-global selectors or mutate host-global state.

- Scope styles to the widget root, or use a Shadow DOM.
- Use unique widget instance IDs instead of fixed DOM IDs.
- Keep event listeners scoped to the mounted widget instance.
- Do not set `document.lang` or `document.title` when mounted in an existing page.
- Do not use host-global `body` styles; set `body` only for standalone mode.
- Support mounting multiple widgets without duplicate global variable or DOM ID conflicts.
- Clipboard APIs require HTTPS or a local secure context such as `localhost`.

## Browser compatibility and limits

- Browser-supported raster image formats can be opened as source images.
- The processed output is exported as JPEG or PNG fallback.
- Clipboard image support varies by browser and requires HTTPS or a local secure context such as `localhost`.
- Uploaded images are limited to 20 MB.
- Large images are proportionally downscaled to a maximum of 16,777,216 pixels and 8192 pixels per dimension.

## License

Copyright 2026 HyoBin Kim. Licensed under the [Apache License, Version 2.0](LICENSE). See [NOTICE](NOTICE) for attribution and third-party dependency notices.
