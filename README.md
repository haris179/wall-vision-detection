# Wall Vision Detection

**Course:** Introduction to Artificial Intelligence
**Teacher:** Sir Awais
**Student:** Hafiz Haris Ahmed Siddiqui (Roll No. 70174913)

**Live app:** https://wall-vision-detection.vercel.app
**Repository:** https://github.com/haris179/wall-vision-detection

## Overview
Wall Vision Detection is a full-stack Node.js web application. The user uploads a photo of a wall. A trained deep learning model checks whether the wall has a crack. The app then shows the result, a confidence score, the likely reason for the crack and a suggested action.

## How it works
1. **Dataset:** "Concrete Crack Images for Classification" (Mendeley Data, https://data.mendeley.com/datasets/5y9wdsg2zt). It has 40,000 images (20,000 `Positive` with cracks and 20,000 `Negative` without), 227 x 227 pixels, collected from METU campus buildings.
2. **Training (Google Colab, `wall_crack_training.ipynb`):**
   - 2,000 random images per class were used (4,000 in total), split 80% training (3,200) and 20% validation (800).
   - Model: MobileNetV2 pretrained on ImageNet (transfer learning) with a new classification head (global average pooling, dropout 0.3, softmax).
   - Input size 224 x 224 RGB, pixel values scaled to [-1, 1].
   - Data augmentation: random horizontal flip, rotation and zoom.
   - Training in two stages: 8 epochs with the base frozen, then 3 epochs of fine-tuning the last 30 layers with a low learning rate.
3. **Export:** the trained model was converted to TensorFlow.js format (`model/`: `model.json`, 3 weight `.bin` files, `class_names.json`).
4. **Backend (Node.js + Express):** loads the model once with pure JavaScript `@tensorflow/tfjs`, resizes the uploaded image with `sharp` and returns a JSON prediction.
5. **Reason engine (`lib/knowledge.js`):** maps the predicted class to a likely cause and a suggested action.
6. **Frontend (`public/`):** plain HTML, CSS and JavaScript with image upload, preview and a result card.
7. **Hosting:** GitHub and Vercel.

## Results (validation set, 800 images)

| Metric | Value |
|---|---|
| Validation accuracy (final epoch) | 99.87% |
| Validation loss (final epoch) | 0.0022 |
| Training accuracy (final epoch) | 99.69% |

Confusion matrix:

| | Predicted Negative | Predicted Positive |
|---|---|---|
| **True Negative** | 385 | 1 |
| **True Positive** | 0 | 414 |

Classification report: precision, recall and F1-score are 1.00 for both classes (Negative: 386 images, Positive: 414 images). Out of 800 validation images, 799 were classified correctly.

## API
- `GET /api/health` returns the server status and whether the model is loaded.
- `POST /api/predict` accepts an image in the form field `image` (JPEG, PNG or WebP, up to 4 MB) and returns `label`, `isCrack`, `confidence`, `probabilities`, `reason`, `suggestion` and `lowConfidence`.

## Project structure
```
api/index.js                 Express app (also used as the Vercel function)
server.js                    local entry point
lib/model.js                 model loading and prediction
lib/knowledge.js             reason and suggestion engine
public/                      frontend (index.html, styles.css, app.js)
model/                       TensorFlow.js model files
wall_crack_training.ipynb    Colab training notebook
vercel.json                  Vercel configuration
```

## Run locally
```
npm install
npm start
```
Then open http://localhost:3000

## Limitations
- The result is crack or no crack. The dataset does not label crack types, so the reason and suggestion are general, pattern-based guidance and not a structural diagnosis. A qualified engineer should inspect serious cracks.
- The accuracy is very high because this dataset is relatively easy and its 40,000 images are small patches cut from only 458 larger photos. Images from the same source photo can appear in both the training and validation sets, so the validation accuracy is probably higher than what the model would score on completely new walls. Performance on real photos with different lighting, paint, texture, stains or shadows can be lower.
- The model was trained on concrete surfaces from one campus, so other wall materials may give less reliable results.
- Low-confidence predictions (below 70%) are flagged in the app.

## Possible future work
- Train on a dataset with labelled crack types (vertical, horizontal, diagonal, stair-step) so the reason can come from the model.
- Add crack width estimation and a more varied dataset.
