# Wall Vision Detection

Full-stack Node.js web application that inspects uploaded wall photos for concrete surface cracks using a TensorFlow.js image classification model and returns the prediction, confidence score, likely causes, and suggested next steps.

## How It Works

1. **Training**: A MobileNetV2 transfer learning model was trained in Google Colab on wall surface images (`224x224` RGB inputs scaled to `[-1, 1]`, softmax output) and exported to TensorFlow.js Layers format (`model/model.json` + `.bin` weight shards).
2. **Dataset**: Trained on the **Concrete Crack Images for Classification** dataset on Mendeley Data (`Negative` / `Positive` classes).
3. **Model Accuracy**: `<!-- TODO: Replace with validation/test accuracy, e.g., 99.2% -->`
4. **Inference**: The Express backend preprocesses uploaded images with `sharp` and runs inference in pure JavaScript using `@tensorflow/tfjs` (CPU backend) so it deploys cleanly to serverless environments like Vercel.
5. **Guidance**: The frontend downscales images to at most `1024px` JPEG before upload, displays class probabilities, and pairs predictions with guidance from `lib/knowledge.js`.

## Run Locally

```bash
npm install
npm start
```

For development with automatic restarts on file changes:

```bash
npm run dev
```

Open `http://localhost:3000`.

### API Endpoints

- `GET /api/health` — returns `{ status, modelLoaded }`
- `POST /api/predict` — multipart form upload with field `image` (JPEG, PNG, or WebP, max 4 MB)

## Deploy to Vercel

1. Push the repository to GitHub (`.gitignore` excludes `.env`, `dataset/`, `*.zip`, `node_modules/`, and `.vercel/`).
2. Import the project in Vercel and deploy. `vercel.json` routes `/api/(.*)` to `api/index.js`, sets `maxDuration: 30`, and includes `model/**` in the serverless bundle.

## Limitations

- Binary surface classification only (`Negative` vs. `Positive`); it does not measure crack width, depth, or structural severity.
- Lighting, shadows, surface textures, paint, or motion blur can reduce accuracy.
- Guidance and suggestions are informational only and do not replace a qualified structural engineer's inspection.

## Author

`<!-- TODO: Your Name -->`
