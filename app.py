"""CreditSmart Analytics - application Flask. Les modèles sont chargés (ou entraînés une seule fois) au démarrage."""
from flask import Flask, render_template, request, jsonify
import ml_pipeline as ml

# Les fichiers statiques sont dans « public/ » (dossier servi directement par Vercel)
app = Flask(__name__, static_folder="public", static_url_path="")
STATE = ml.load_or_train()          # aucun entraînement ensuite : on réutilise les résultats en mémoire
PAGES = {"index": "Accueil", "eda": "Exploration", "preprocessing": "Préparation",
         "regression": "Régression", "classification": "Classification", "simulation": "Simulation",
         "apropos": "À propos"}


def show(tpl):
    return render_template(f"{tpl}.html", r=STATE["res"], active=tpl, pages=PAGES)


@app.route("/")
def index(): return show("index")
@app.route("/eda")
def eda(): return show("eda")
@app.route("/preprocessing")
def preprocessing(): return show("preprocessing")
@app.route("/regression")
def regression(): return show("regression")
@app.route("/classification")
def classification(): return show("classification")
@app.route("/simulation")
def simulation(): return show("simulation")
@app.route("/apropos")
def apropos(): return show("apropos")


@app.post("/api/predict")
def api_predict():
    """Estimation pédagogique : montant (régression) et, si full=true, risque de défaut (Random Forest)."""
    try:
        d = request.get_json(force=True)
        for k in ("age", "revenu_mensuel_mad", "ratio_endettement", "duree_credit_mois"):
            if d.get(k) not in ("", None):
                float(d[k])
        if d.get("age") not in ("", None) and not 18 <= float(d["age"]) <= 70:
            return jsonify(error="L'âge doit être compris entre 18 et 70 ans."), 400
        if d.get("ratio_endettement") not in ("", None) and not 0 <= float(d["ratio_endettement"]) <= 1:
            return jsonify(error="Le ratio d'endettement doit être compris entre 0 et 1."), 400
        return jsonify(ml.predict(STATE, d, with_risk=bool(d.get("full"))))
    except (ValueError, TypeError):
        return jsonify(error="Valeurs invalides : vérifiez les champs numériques."), 400


@app.errorhandler(404)
def nf(e): return render_template("base.html", r=STATE["res"], active="", pages=PAGES, notfound=True), 404


if __name__ == "__main__":
    app.run(debug=False, port=5001
           )
