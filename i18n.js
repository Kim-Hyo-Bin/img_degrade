window.ImageDegraderI18n = (() => {
  const translations = {
    en: {
      title: 'Image Degrader', titleFirst: 'Image', titleSecond: 'Degrader', clearImage: 'Clear image', copyJpeg: 'Copy JPEG',
      uploadTitle: 'Drop an image here', uploadHint: 'Drag and drop or', chooseFile: 'Choose file',
      supportedTypes: 'JPEG · PNG · WebP · GIF · BMP · AVIF · Max 20MB', dropHere: 'Drop here',
      strength: 'Degradation strength', mosquitoNoise: 'Mosquito Noise', brightness: 'Brightness', low: 'Low', original: 'Original', strong: 'Strong', dark: 'Dark', bright: 'Bright',
      uploadAria: 'Upload image', previewAria: 'Degraded image preview',
      invalidFile: 'Only supported raster image files can be uploaded', tooLarge: 'Images must be 20MB or smaller',
      ready: 'Image ready', decodeError: 'This image cannot be opened by the browser',
      jpegFailed: 'JPEG conversion failed', jpegCopied: 'JPEG copied to clipboard',
      pngCopied: 'Compatible PNG copied instead', downloadFallback: 'JPEG downloaded because clipboard image copying is unavailable', cleared: 'Image cleared'
    },
    ko: {
      title: '이미지 열화기', titleFirst: '이미지', titleSecond: '열화기', clearImage: '이미지 지우기', copyJpeg: 'JPEG 복사',
      uploadTitle: '이미지를 올려주세요', uploadHint: '드래그 앤 드롭 또는', chooseFile: '파일 선택',
      supportedTypes: 'JPEG · PNG · WebP · GIF · BMP · AVIF · 최대 20MB', dropHere: '여기에 놓기',
      strength: '열화 강도', mosquitoNoise: '잔물결 노이즈', brightness: '밝기', low: '낮음', original: '원본', strong: '강함', dark: '어둡게', bright: '밝게',
      uploadAria: '이미지 업로드', previewAria: '열화 처리된 이미지 미리보기',
      invalidFile: '지원되는 래스터 이미지 파일만 업로드할 수 있습니다', tooLarge: '이미지는 20MB 이하만 업로드할 수 있습니다',
      ready: '이미지가 준비되었습니다', decodeError: '이 이미지는 브라우저에서 열 수 없습니다',
      jpegFailed: 'JPEG 변환에 실패했습니다', jpegCopied: 'JPEG가 클립보드에 복사되었습니다',
      pngCopied: '호환 형식인 PNG로 복사되었습니다', downloadFallback: '클립보드 지원이 없어 JPEG로 다운로드되었습니다', cleared: '이미지가 지워졌습니다'
    }
  };

  function normalize(language) { return language === 'ko' ? 'ko' : 'en'; }
  function getInitial() { return navigator.language?.toLowerCase().startsWith('ko') ? 'ko' : 'en'; }

  function createInstance(initial) {
    let current = normalize(initial);
    function t(key) { return translations[current][key] || translations.en[key] || key; }
    function apply(root) {
      if (root === document) {
        document.documentElement.lang = current;
        document.title = t('title');
      } else {
        root?.setAttribute?.('lang', current);
      }
      root?.querySelectorAll?.('[data-i18n]').forEach((element) => {
        if (element.dataset.i18n !== 'title') element.textContent = t(element.dataset.i18n);
      });
    }
    function setLanguage(language, root) { current = normalize(language); apply(root); }
    return { t, apply, setLanguage, get current() { return current; } };
  }

  function getStandaloneInitial() {
    const documentLanguage = document.documentElement.lang?.toLowerCase();
    if (documentLanguage === 'ko') return 'ko';
    if (documentLanguage === 'en') return 'en';
    return getInitial();
  }

  return { getInitial: getStandaloneInitial, createInstance };
})();
