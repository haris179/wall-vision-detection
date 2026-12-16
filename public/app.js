(() => {
  const MAX_DIMENSION = 1024;
  const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

  const themeToggle = document.getElementById('themeToggle');
  const themeIcon = document.getElementById('themeIcon');
  const themeLabel = document.getElementById('themeLabel');

  const dropZone = document.getElementById('dropZone');
  const fileInput = document.getElementById('fileInput');
  const uploadPrompt = document.getElementById('uploadPrompt');
  const previewContainer = document.getElementById('previewContainer');
  const previewImage = document.getElementById('previewImage');
  const fileMeta = document.getElementById('fileMeta');
  const changeBtn = document.getElementById('changeBtn');
  const analyzeBtn = document.getElementById('analyzeBtn');
  const loadingState = document.getElementById('loadingState');
  const errorBanner = document.getElementById('errorBanner');

  const resultCard = document.getElementById('resultCard');
  const emptyResult = document.getElementById('emptyResult');
  const statusBadge = document.getElementById('statusBadge');
  const resultLabel = document.getElementById('resultLabel');
  const confidenceValue = document.getElementById('confidenceValue');
  const lowConfidenceNote = document.getElementById('lowConfidenceNote');
  const probabilityBars = document.getElementById('probabilityBars');
  const reasonText = document.getElementById('reasonText');
  const suggestionText = document.getElementById('suggestionText');

  let preparedBlob = null;
  let previewObjectUrl = null;

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    themeIcon.textContent = theme === 'dark' ? '☀️' : '🌙';
    themeLabel.textContent = theme === 'dark' ? 'Light' : 'Dark';
    localStorage.setItem('theme', theme);
  }

  const savedTheme = localStorage.getItem('theme');
  const prefersDark =
    window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  applyTheme(savedTheme || (prefersDark ? 'dark' : 'light'));

  themeToggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'dark' ? 'light' : 'dark');
  });

  function showError(message) {
    errorBanner.textContent = message;
    errorBanner.classList.remove('hidden');
  }

  function clearError() {
    errorBanner.textContent = '';
    errorBanner.classList.add('hidden');
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Could not read the selected image file.'));
      };
      img.src = url;
    });
  }

  async function downscaleToJpeg(file) {
    const img = await loadImageFromFile(file);
    let { width, height } = img;

    if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
      if (width >= height) {
        height = Math.round((height * MAX_DIMENSION) / width);
        width = MAX_DIMENSION;
      } else {
        width = Math.round((width * MAX_DIMENSION) / height);
        height = MAX_DIMENSION;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error('Failed to encode image as JPEG.'));
        },
        'image/jpeg',
        0.9
      );
    });

    return { blob, width, height };
  }

  async function handleFileSelection(file) {
    clearError();
    if (!file) return;

    if (!ALLOWED_TYPES.has(file.type)) {
      showError('Invalid file type. Please choose a JPEG, PNG, or WebP image.');
      return;
    }

    try {
      const { blob, width, height } = await downscaleToJpeg(file);
      if (blob.size > 4 * 1024 * 1024) {
        showError('Processed image exceeds the 4 MB upload limit.');
        return;
      }

      preparedBlob = blob;
      if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl = URL.createObjectURL(blob);

      previewImage.src = previewObjectUrl;
      fileMeta.textContent = `${width}×${height} JPEG · ${formatBytes(blob.size)}`;
      uploadPrompt.classList.add('hidden');
      previewContainer.classList.remove('hidden');
      analyzeBtn.disabled = false;
    } catch (err) {
      preparedBlob = null;
      analyzeBtn.disabled = true;
      showError(err.message || 'Unable to process image.');
    }
  }

  dropZone.addEventListener('click', (e) => {
    if (e.target === changeBtn) return;
    fileInput.click();
  });

  changeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    fileInput.click();
  });

  dropZone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInput.click();
    }
  });

  fileInput.addEventListener('change', () => {
    if (fileInput.files && fileInput.files[0]) {
      handleFileSelection(fileInput.files[0]);
    }
    fileInput.value = '';
  });

  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('drag-over');
  });

  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('drag-over');
  });

  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) handleFileSelection(file);
  });

  function renderResult(data) {
    emptyResult.classList.add('hidden');
    resultCard.classList.remove('hidden');

    statusBadge.textContent = data.isCrack ? 'Crack' : 'Healthy';
    statusBadge.className = `status-badge ${data.isCrack ? 'crack' : 'safe'}`;

    resultLabel.textContent = data.label;
    confidenceValue.textContent = `${Number(data.confidence).toFixed(1)}%`;

    lowConfidenceNote.classList.toggle('hidden', !data.lowConfidence);

    probabilityBars.innerHTML = '';
    const entries = Object.entries(data.probabilities || {});
    for (const [name, value] of entries) {
      const isNegative = name.toLowerCase().includes('negative');
      const displayName = isNegative ? `${name} (No Crack)` : `${name} (Crack)`;
      const pct = Math.max(0, Math.min(100, Number(value) || 0));

      const row = document.createElement('div');
      row.className = 'prob-row';

      const meta = document.createElement('div');
      meta.className = 'prob-meta';

      const labelSpan = document.createElement('span');
      labelSpan.textContent = displayName;
      const pctSpan = document.createElement('span');
      pctSpan.textContent = `${pct.toFixed(1)}%`;
      meta.append(labelSpan, pctSpan);

      const track = document.createElement('div');
      track.className = 'prob-track';

      const fill = document.createElement('div');
      fill.className = `prob-fill ${isNegative ? 'safe' : 'crack'}`;
      fill.style.width = `${pct}%`;
      track.appendChild(fill);

      row.append(meta, track);
      probabilityBars.appendChild(row);
    }

    reasonText.textContent = data.reason;
    suggestionText.textContent = data.suggestion;
  }

  analyzeBtn.addEventListener('click', async () => {
    if (!preparedBlob) return;

    clearError();
    analyzeBtn.disabled = true;
    loadingState.classList.remove('hidden');

    try {
      const formData = new FormData();
      formData.append('image', preparedBlob, 'wall.jpg');

      const response = await fetch('/api/predict', {
        method: 'POST',
        body: formData
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || `Request failed (${response.status})`);
      }

      renderResult(payload);
    } catch (err) {
      showError(err.message || 'Failed to analyze image.');
    } finally {
      loadingState.classList.add('hidden');
      analyzeBtn.disabled = false;
    }
  });
})();
