# RoadSafe AI

RoadSafe AI is an India-focused road accident analytics and severity-classification demo built with React, Vite, Tailwind CSS, FastAPI, Pandas, and scikit-learn.

## Start locally

1. Install Node.js dependencies: `npm install`
2. Install Python dependencies: `python -m pip install -r backend/requirements.txt`
3. Start the API in one terminal: `npm run backend`
4. Start the frontend in another terminal: `npm run dev`

The Vite development server proxies `/api` requests to FastAPI on `http://127.0.0.1:8000`.

## Dataset and model scope

The included CSV is a synthetic, India-focused dataset with 20,000 accident records. It contains state, city, coordinates, date/time, road type, lanes, traffic-signal presence, weather, visibility, temperature, traffic density, cause, severity, vehicles involved, casualties, and a provided risk score. It does **not** contain vehicle types, road-surface or lighting conditions, humidity, rainfall, or independently counted fatalities. The interface only filters or predicts with supported fields; it does not infer those missing measurements.

The prediction target is recorded accident severity (minor, major, fatal), not whether an accident will occur. The API trains and evaluates Logistic Regression, Random Forest, and XGBoost (when available) on the same stratified held-out split, and reports a majority-class baseline plus balanced accuracy. A model is flagged as unsupported unless its balanced accuracy clears that baseline by at least two percentage points. The included dataset currently does not clear this check, so its severity output is exploratory and must not be used for real-world safety decisions. Displayed score distributions are uncalibrated and are not confidence estimates. SHAP explanations are returned when the optional SHAP dependency is installed.

Year-over-year analytics compare the same date window in each year, avoiding misleading comparisons when the latest year is incomplete. Coordinate hotspots use DBSCAN with a 5 km neighborhood; they show concentration among the supplied records, not verified road danger.

## Weather data

Historical charts use the dataset's recorded weather values. Current weather is only available when an OpenWeather API key is configured as `OPENWEATHER_API_KEY` in the backend environment.

## Vercel API configuration

The frontend uses `/api` by default (through the Vite proxy in local development). Set `VITE_API_BASE_URL` to the deployed FastAPI API base URL, including `/api`, when the frontend and backend are hosted separately. The backend and the dataset CSV must both be deployed for live analytics, hotspots, predictions, and historical weather pages to work.

## Optional PostgreSQL prediction history

The prediction API can save requests and results to PostgreSQL when `DATABASE_URL` is configured (for example, `postgresql+psycopg://user:password@localhost:5432/roadsafe`). Apply `backend/migrations/001_prediction_history.sql` before enabling this setting. Without a database URL, predictions run without persistence.
