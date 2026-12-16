const fs = require('fs');
const path = require('path');
const tf = require('@tensorflow/tfjs');
const sharp = require('sharp');

const MODEL_DIR = path.resolve(__dirname, '..', 'model');
const INPUT_SIZE = 224;

let cachedModel = null;
let cachedClassNames = null;
let loadingPromise = null;

function isModelLoaded() {
  return cachedModel !== null;
}

async function loadModel() {
  if (cachedModel) {
    return { model: cachedModel, classNames: cachedClassNames };
  }

  if (loadingPromise) {
    return loadingPromise;
  }

  loadingPromise = (async () => {
    await tf.setBackend('cpu');
    await tf.ready();

    const modelJsonPath = path.join(MODEL_DIR, 'model.json');
    const classNamesPath = path.join(MODEL_DIR, 'class_names.json');

    const modelJson = JSON.parse(fs.readFileSync(modelJsonPath, 'utf8'));
    const classNames = JSON.parse(fs.readFileSync(classNamesPath, 'utf8'));

    const manifest = modelJson.weightsManifest || [];
    const weightSpecs = [];
    const shardBuffers = [];

    for (const group of manifest) {
      if (Array.isArray(group.weights)) {
        weightSpecs.push(...group.weights);
      }
      if (Array.isArray(group.paths)) {
        for (const relPath of group.paths) {
          const shardPath = path.join(MODEL_DIR, relPath);
          shardBuffers.push(fs.readFileSync(shardPath));
        }
      }
    }

    const combined = Buffer.concat(shardBuffers);
    const weightData = combined.buffer.slice(
      combined.byteOffset,
      combined.byteOffset + combined.byteLength
    );

    const model = await tf.loadLayersModel(
      tf.io.fromMemory({
        modelTopology: modelJson.modelTopology,
        weightSpecs,
        weightData
      })
    );

    cachedModel = model;
    cachedClassNames = classNames;
    return { model: cachedModel, classNames: cachedClassNames };
  })();

  try {
    return await loadingPromise;
  } catch (err) {
    loadingPromise = null;
    throw err;
  }
}

async function preprocessImage(imageBuffer) {
  const { data, info } = await sharp(imageBuffer)
    .rotate()
    .resize(INPUT_SIZE, INPUT_SIZE, { fit: 'cover' })
    .toColorspace('srgb')
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  if (info.width !== INPUT_SIZE || info.height !== INPUT_SIZE || info.channels !== 3) {
    throw new Error('Unexpected image dimensions after preprocessing.');
  }

  const floatData = new Float32Array(INPUT_SIZE * INPUT_SIZE * 3);
  for (let i = 0; i < data.length; i += 1) {
    floatData[i] = data[i] / 127.5 - 1;
  }

  return tf.tensor4d(floatData, [1, INPUT_SIZE, INPUT_SIZE, 3]);
}

async function predictImage(imageBuffer) {
  const { model, classNames } = await loadModel();
  const inputTensor = await preprocessImage(imageBuffer);
  let outputTensor = null;

  try {
    outputTensor = model.predict(inputTensor);
    const rawProbs = await outputTensor.data();
    const probsArray = Array.from(rawProbs);

    let bestIndex = 0;
    for (let i = 1; i < probsArray.length; i += 1) {
      if (probsArray[i] > probsArray[bestIndex]) {
        bestIndex = i;
      }
    }

    const probabilities = {};
    classNames.forEach((name, idx) => {
      probabilities[name] = Number(((probsArray[idx] || 0) * 100).toFixed(2));
    });

    const topClass = classNames[bestIndex] || String(bestIndex);
    const confidence = Number(((probsArray[bestIndex] || 0) * 100).toFixed(2));

    return {
      className: topClass,
      confidence,
      probabilities
    };
  } finally {
    inputTensor.dispose();
    if (outputTensor) {
      if (Array.isArray(outputTensor)) {
        outputTensor.forEach((t) => t.dispose());
      } else {
        outputTensor.dispose();
      }
    }
  }
}

module.exports = {
  loadModel,
  isModelLoaded,
  predictImage
};
