"""Pipeline ML de CreditSmart Analytics : nettoyage, features, entraînement, résultats.
Tout est calculé UNE fois puis sauvegardé avec Joblib (models/)."""
import json, os
import numpy as np, pandas as pd, joblib
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.linear_model import LinearRegression
from sklearn.svm import SVC
from sklearn.neighbors import KNeighborsClassifier
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (mean_absolute_error, mean_squared_error, r2_score, accuracy_score,
                             precision_recall_fscore_support, confusion_matrix, classification_report)

BASE = os.path.dirname(os.path.abspath(__file__))
CSV, MDIR = os.path.join(BASE, "data", "credits_bancaires.csv"), os.path.join(BASE, "models")
SAMPLE_SIZE, RS = 180, 42                      # échantillon représentatif (150-200 lignes)
CAT = ["genre", "ville", "situation_familiale", "niveau_education", "secteur_activite", "historique_credit"]
NUM = ["age", "anciennete_emploi_ans", "revenu_mensuel_mad", "nb_dependants",
       "nb_credits_precedents", "ratio_endettement", "duree_credit_mois"]
NEW = ["capacite_remboursement", "risque_score"]
RAW = ["age", "genre", "ville", "situation_familiale", "niveau_education", "secteur_activite",
       "anciennete_emploi_ans", "revenu_mensuel_mad", "nb_dependants", "historique_credit",
       "nb_credits_precedents", "ratio_endettement", "duree_credit_mois"]
FEATURES = RAW + NEW
SCALED = NUM + NEW
MODELS = {"SVM (rbf)": SVC(kernel="rbf", random_state=RS), "KNN (k=5)": KNeighborsClassifier(n_neighbors=5),
          "Decision Tree": DecisionTreeClassifier(random_state=RS),
          "Random Forest": RandomForestClassifier(n_estimators=100, random_state=RS)}


class Prep:
    """Imputation -> features -> LabelEncoder -> StandardScaler. Ajusté sur le TRAIN uniquement (pas de leakage)."""
    def fit(self, train, all_cats):
        self.med = {c: float(train[c].median()) for c in NUM}
        self.mode = {c: train[c].mode()[0] for c in CAT}
        self.le = {c: LabelEncoder().fit(all_cats[c].dropna()) for c in CAT}
        self.sc = StandardScaler().fit(self._feat(train)[SCALED])
        return self

    def _feat(self, df):
        d = df[RAW].copy()
        for c in NUM: d[c] = pd.to_numeric(d[c], errors="coerce").fillna(self.med[c])
        for c in CAT: d[c] = d[c].where(d[c].isin(self.le[c].classes_), self.mode[c])
        d["capacite_remboursement"] = d.revenu_mensuel_mad * (0.40 - d.ratio_endettement)
        d["risque_score"] = d.nb_credits_precedents * d.ratio_endettement
        for c in CAT: d[c] = self.le[c].transform(d[c])
        return d[FEATURES]

    def transform(self, df):
        d = self._feat(df)
        d[SCALED] = self.sc.transform(d[SCALED])
        return d


def _py(o):
    return json.loads(json.dumps(o, default=lambda x: x.item() if hasattr(x, "item") else str(x)))


def train_all():
    raw = pd.read_csv(CSV)
    dd = raw.drop_duplicates(subset=raw.columns.drop("id"))          # doublons (hors id)
    s, _ = train_test_split(dd, train_size=SAMPLE_SIZE, stratify=dd.defaut_paiement, random_state=RS)
    s = s.reset_index(drop=True)
    tr, te = train_test_split(s, test_size=0.2, stratify=s.defaut_paiement, random_state=RS)
    prep = Prep().fit(tr, dd)
    Xtr, Xte = prep.transform(tr), prep.transform(te)
    R = {}
    # --- Données / EDA ---
    miss = s.isnull().sum()
    out = {"revenu < 0": int((s.revenu_mensuel_mad < 0).sum()), "ratio > 1": int((s.ratio_endettement > 1).sum()),
           "âge hors [18, 70]": int(((s.age < 18) | (s.age > 70)).sum())}
    q1, q3 = s.montant_credit_mad.quantile([.25, .75]); iqr = q3 - q1
    out["montant (IQR, conservés)"] = int((s.montant_credit_mad > q3 + 1.5 * iqr).sum())
    cnt, edges = np.histogram(s.montant_credit_mad, bins=12)
    num_cols = NUM + ["montant_credit_mad", "defaut_paiement"]
    R["kpi"] = dict(raw_rows=len(raw), raw_cols=raw.shape[1], dups=int(raw.duplicated(subset=raw.columns.drop("id")).sum()),
                    sample=len(s), n_models=5, default_pct=round(100 * s.defaut_paiement.mean(), 1),
                    risk_clients=int(s.defaut_paiement.sum()), raw_default_pct=round(100 * raw.defaut_paiement.mean(), 1))
    R["eda"] = dict(head=s.head(8).fillna("—").to_dict("records"), dtypes={c: str(t) for c, t in s.dtypes.items()},
                    missing=miss[miss > 0].to_dict(), missing_pct=round(100 * miss.sum() / s.size, 2),
                    hist=dict(labels=[f"{int(a/1000)}k" for a in edges[:-1]], counts=cnt.tolist()),
                    classes=s.defaut_paiement.value_counts().sort_index().tolist(),
                    corr=s[num_cols].corr().round(2).to_dict(),
                    sector=s.groupby("secteur_activite").montant_credit_mad.mean().round(0).to_dict(),
                    hist_default=(s.groupby("historique_credit").defaut_paiement.mean() * 100).round(1).sort_values().to_dict(),
                    scatter=s[["revenu_mensuel_mad", "montant_credit_mad", "defaut_paiement"]].dropna().values.tolist())
    rev_b = s.revenu_mensuel_mad.mean()
    R["prep"] = dict(dups=R["kpi"]["dups"], outliers=out, missing=miss[miss > 0].to_dict(),
                     medians={k: round(v, 2) for k, v in prep.med.items() if k in miss[miss > 0].index},
                     mode=prep.mode["historique_credit"], rows_after=dict(train=len(tr), test=len(te)),
                     scaled=[dict(var=c, mean=round(float(Xtr[c].mean()), 3), std=round(float(Xtr[c].std(ddof=0)), 3)) for c in SCALED],
                     revenu_before=round(float(rev_b), 1), revenu_after=round(float(tr.revenu_mensuel_mad.fillna(prep.med["revenu_mensuel_mad"]).mean()), 1))
    # --- Régression ---
    ytr_r, yte_r = tr.montant_credit_mad, te.montant_credit_mad
    lr = LinearRegression().fit(Xtr, ytr_r); p = lr.predict(Xte)
    cv = cross_val_score(LinearRegression(), Xtr, ytr_r, cv=5, scoring="r2")
    R["reg"] = dict(mae=mean_absolute_error(yte_r, p), mse=mean_squared_error(yte_r, p), rmse=mean_squared_error(yte_r, p) ** .5,
                    r2=r2_score(yte_r, p), r2_train=r2_score(ytr_r, lr.predict(Xtr)), cv=cv.tolist(), cv_mean=cv.mean(),
                    cv_std=cv.std(), points=np.c_[yte_r, p].round(0).tolist(), mean_amount=float(s.montant_credit_mad.mean()))
    # --- Classification ---
    ytr, yte = tr.defaut_paiement, te.defaut_paiement
    clf, res = {}, {}
    for name, m in MODELS.items():
        m.fit(Xtr, ytr); pr = m.predict(Xte); clf[name] = m
        P, Rc, F, _ = precision_recall_fscore_support(yte, pr, average="macro", zero_division=0)
        r1 = precision_recall_fscore_support(yte, pr, labels=[1], zero_division=0)[1][0]
        cm = confusion_matrix(yte, pr, labels=[0, 1])
        cvs = cross_val_score(m, Xtr, ytr, cv=5, scoring="recall_macro")
        res[name] = dict(acc=accuracy_score(yte, pr), prec=P, rec=Rc, f1=F, recall1=r1, cm=cm.tolist(), fn=int(cm[1, 0]),
                         loss=int(cm[1, 0]) * 150000 * 0.7, cv=cvs.tolist(), cv_mean=cvs.mean(), cv_std=cvs.std(),
                         train_recall=precision_recall_fscore_support(ytr, m.predict(Xtr), average="macro")[1],
                         report=classification_report(yte, pr, zero_division=0))
    rf = clf["Random Forest"]
    fi = sorted(zip(FEATURES, rf.feature_importances_), key=lambda t: -t[1])[:10]
    R["clf"] = dict(models=res, fi=fi, best=max(res, key=lambda k: res[k]["recall1"]), test_n=len(te),
                    prop=dict(global_=round(float(s.defaut_paiement.mean()), 3), train=round(float(ytr.mean()), 3), test=round(float(yte.mean()), 3)))
    R["defaults"] = dict(prep.med, **{c: prep.mode[c] for c in CAT})
    R["choices"] = {c: sorted(dd[c].dropna().unique().tolist()) for c in CAT}
    R = _py(R)
    os.makedirs(MDIR, exist_ok=True)
    state = dict(reg=lr, clf=clf, prep=prep, res=R)
    joblib.dump(lr, f"{MDIR}/regression_model.pkl"); joblib.dump(clf, f"{MDIR}/classification_model.pkl")
    joblib.dump(prep, f"{MDIR}/preprocessing.pkl"); joblib.dump(R, f"{MDIR}/results.pkl")
    return state


def load_or_train():
    """Charge les modèles sauvegardés ; entraîne seulement s'ils sont absents."""
    try:
        return dict(reg=joblib.load(f"{MDIR}/regression_model.pkl"), clf=joblib.load(f"{MDIR}/classification_model.pkl"),
                    prep=joblib.load(f"{MDIR}/preprocessing.pkl"), res=joblib.load(f"{MDIR}/results.pkl"))
    except Exception:
        return train_all()


def predict(state, form, with_risk=True):
    """form : dict de champs bruts (les champs absents sont imputés par médiane/mode du train)."""
    row = {c: (form.get(c) if form.get(c) not in ("", None) else np.nan) for c in RAW}
    X = state["prep"].transform(pd.DataFrame([row]))
    out = dict(montant=max(0.0, float(state["reg"].predict(X)[0])))
    if with_risk:
        rf = state["clf"]["Random Forest"]
        out["proba"] = float(rf.predict_proba(X)[0][1]); out["risk"] = int(rf.predict(X)[0])
    return out
