const express = require('express');
const multer = require('multer');
const { loadModel, isModelLoaded, predictImage } = require('../lib/model');
const { getKnowledge } = require('../lib/knowledge');

const MAX_FILE_SIZE = 4 * 1024 * 1024; // 4 MB
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const app = express();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      const err = new Error('Invalid file type. Only JPEG, PNG, and WebP images are supported.');
      err.status = 400;
      err.code = 'INVALID_FILE_TYPE';
      return cb(err);
    }
    cb(null, true);
  }
});

function handleUpload(req, res, next) {
  upload.single('image')(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          error: 'File too large. Maximum allowed size is 4 MB.'
        });
      }
      if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        return res.status(400).json({
          error: "Invalid upload field. Send the image using form field 'image'."
        });
      }
      return res.status(400).json({ error: err.message });
    }

    return res.status(err.status || 400).json({ error: err.message });
  });
}

app.get('/api/health', async (_req, res) => {
  try {
    if (!isModelLoaded()) {
      await loadModel();
    }
    return res.json({
      status: 'ok',
      modelLoaded: isModelLoaded()
    });
  } catch (err) {
    return res.status(500).json({
      status: 'error',
      modelLoaded: false,
      error: err.message || 'Failed to load model.'
    });
  }
});

app.post('/api/predict', handleUpload, async (req, res) => {
  if (!req.file || !req.file.buffer || req.file.buffer.length === 0) {
    return res.status(400).json({
      error: "No image file provided. Upload a JPEG, PNG, or WebP image in the 'image' field."
    });
  }

  try {
    const prediction = await predictImage(req.file.buffer);
    const knowledge = getKnowledge(prediction.className);

    return res.json({
      label: knowledge.label,
      isCrack: knowledge.isCrack,
      confidence: prediction.confidence,
      probabilities: prediction.probabilities,
      reason: knowledge.reason,
      suggestion: knowledge.suggestion,
      lowConfidence: prediction.confidence < 70
    });
  } catch (err) {
    const isImageDecodeError =
      /input buffer|unsupported image|corrupt|premature|heif|jpeg|png|webp|vips/i.test(
        err.message || ''
      );

    if (isImageDecodeError) {
      return res.status(400).json({
        error: 'Could not decode image file. Please upload a valid JPEG, PNG, or WebP photo.'
      });
    }

    return res.status(500).json({
      error: 'Prediction failed. Please try again.'
    });
  }
});

module.exports = app;
