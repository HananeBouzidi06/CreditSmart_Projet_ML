# CreditSmart Analytics

Prédiction du montant de crédit et détection du risque de défaut bancaire — *Banking & Finance, Credit Risk*.
Application web Flask construite à partir du projet Machine Learning (module ML, formateur SALHI Abderrahman).

## Objectifs
- Explorer et préparer un dataset de demandes de crédit (`credits_bancaires.csv`, 612 lignes × 16 colonnes).
- **Régression** : estimer le montant de crédit (Linear Regression).
- **Classification** : détecter le risque de défaut (SVM, KNN, Decision Tree, Random Forest), avec le **Recall de la classe 1** comme métrique prioritaire.
- Simuler un profil client (estimations pédagogiques, pas des décisions bancaires).

## Technologies
Python · Flask · Pandas · NumPy · Scikit-learn · Joblib · HTML/CSS/JavaScript · Chart.js (via CDN).

## Fonctionnement
- Les doublons sont retirés (hors `id`), puis un échantillon stratifié de 180 lignes est tiré (`random_state=42`).
- Split 80/20 avec `stratify=y`, utilisé pour la régression et la classification.
- Imputation (médiane/mode), LabelEncoder et StandardScaler sont ajustés sur le **train uniquement** (pas de data leakage).
- Entraînement **une seule fois** ; modèles et résultats sauvegardés dans `models/` (Joblib). Supprimez `models/*.pkl` pour réentraîner.
- Aucun GridSearchCV/RandomizedSearchCV. Probabilité de défaut de la simulation : Random Forest.

## Structure
```
CreditSmart-Analytics/
├── app.py              # routes Flask + API de prédiction
├── ml_pipeline.py      # nettoyage, features, entraînement, résultats
├── requirements.txt
├── data/credits_bancaires.csv
├── models/             # *.pkl générés automatiquement
├── templates/          # base, index, eda, preprocessing, regression, classification, simulation
└── static/             # css/style.css, js/main.js, images/
```

## Installation (Windows / VS Code)
```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python app.py
```
Puis ouvrir http://127.0.0.1:5001

## Pages
Accueil · Exploration (EDA) · Préparation · Régression · Classification · Simulation du risque.

## Limites
Résultats calculés sur un petit échantillon : les métriques sont modestes et varient selon l'échantillon. Chart.js est chargé depuis un CDN (connexion requise).

## Lien de Projet :
https://creditsmartprojetml.vercel.app/
