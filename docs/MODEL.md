# Landmark recognition model v1

See the [city map guide](MAPS.md) for the current release.

This report covers the original CPU classifier. See the [CUDA experiment](../ml/gpu/metrics.json) for the additional model, its results and the decision to retain the default.

## Decision

A caller can refer to Red Fort as “laal quila”. FrostLink suggests a pickup landmark while keeping confirmation with the dispatcher. Ten classes match the ordering in data.js. A result of −1 means the operator must supply the landmark. Neither the classifier nor a text model decides who receives accommodation.

## Data and preprocessing

The training set in ml/landmarks.tsv is an original, manually authored test corpus with synthetic examples in English, Hindi, Tamil and transliteration. No volunteer calls were collected. The public shelter sample supplies names and context only. No representative labeled emergency transcript dataset was established. We considered [IndicVoices](https://huggingface.co/datasets/ai4bharat/IndicVoices) for future speech testing. A general speech corpus does not establish labels for our ten pickup classes or consent to reuse emergency calls. No IndicVoices records were imported. The evaluation cannot measure real callers, noise, dialects or regional coverage.

The 100 training aliases have ten examples per class. Validation contains 40 known examples and 20 out-of-scope phrases. Testing contains 50 known and 20 out-of-scope phrases. The training script rejects duplicate normalized strings across splits. Related spellings are intentionally similar. The author and place vocabulary are shared across splits, so this is a development benchmark.

Normalize lowercase text to NFC, keep letters and combining marks, collapse whitespace, pad the boundaries and form 2–4 character sequences. Fit a 1,410-feature TF-IDF vocabulary on training text only. Normalize to unit length. Score the best training alias for each landmark and compare the top two distinct classes. Inputs with no features, a low score or insufficient separation go to review. A score is a cosine similarity, not a probability.

## Validation and selection

Each candidate uses the same fixed split. The grid checks minimum score from 0.05 to 1.55 in 0.05 steps and margin from 0.025 to 0.4 in 0.025 steps. Costs are four for a wrong suggestion and one for abstaining on a known place. This choice values avoiding incorrect suggestions. Classifier regularization was fixed, not optimized on the test set.

| Algorithm | Validation accuracy | Macro F1 | Weighted errors |
|---|---:|---:|---:|
| Nearest alias | 93.33% | 0.9355 | 4 |
| Class centroid | 93.33% | 0.9383 | 7 |
| Logistic regression, C=6 | 96.67% | 0.9724 | 5 |

Nearest alias wins on the declared error cost. The minimum similarity is 0.70 and minimum margin is 0.05. Separate five-fold stratified checks on training aliases with a forced nearest-class choice gave 85%, 70%, 95%, 85% and 60% accuracy, mean 79% and standard deviation 12.4 percentage points. This closed-set diagnostic excludes abstention and unknowns. It shows sensitivity to the specific aliases supplied.

## Fixed test set

| Outcome | Result |
|---|---:|
| Overall, including unknown rejection | 64/70 (91.43%) |
| Macro F1 across 11 outcomes | 0.9189 |
| Correct suggestions among accepted predictions | 44/44 |
| Known phrases resolved | 44/50 (88%) |
| Unknowns rejected | 20/20 |
| No suggestion on a known phrase | 6/50 |

The six misses were three Old Delhi variants and one each for Chandni Chowk, Connaught Place and Jama Masjid. The model abstained in all six. Review ml/predictions.json and ml/metrics.json for individual decisions and the confusion matrix in label order −1 to 9. Future evaluation should hold entire speakers, alias families and collection sites out of training and include ambiguous multi-location examples.

The application combines this model with deterministic parsing. Exact matches can override abstention, conflicting matches lead to review, and group counts and facilities come from a small vocabulary. The scores above are for the stand-alone model only. Exact parsing can make mistakes on negation, address numbers or mixed languages. Confirm every field. No demand forecast is justified by one historical snapshot. The Insights chart counts actual shift records. Closure planning reruns allocation with each shelter excluded.

## Reproduction and monitoring

Use Python 3.11.7. Create a virtual environment, activate it and install requirements.txt. On the review PC the project .venv reuses the installed scientific libraries. Run python ml/train.py, python ml/validate.py, npm test and npm run build in that order. The training script outputs a portable sparse JavaScript artifact in web/model.js. The source dataset fingerprint is stored in ml/metrics.json. All 70 JavaScript predictions matched Python in the parity test.

POST /api/interpret runs synchronous inference. GET /api/metrics counts parsed calls and method choices since startup without logging text. Counters are diagnostic and do not measure field accuracy. The model fits on CPU. Local PyTorch was CPU-only and the selected scikit-learn estimator needs no GPU or hosted training endpoint.
