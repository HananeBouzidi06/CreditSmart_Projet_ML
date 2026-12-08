// Graphiques Chart.js (données déjà calculées côté serveur dans R) + formulaires de simulation.
const C = {blue: "#2496ED", navy: "#142B4A", gold: "#E5B93F", grey: "#c9d6e8"};
const mk = (id, type, data, opt = {}) => { const e = document.getElementById(id); if (e && window.Chart) new Chart(e, {type, data, options: Object.assign({responsive: true, maintainAspectRatio: false}, opt)}); };
const nf = n => Math.round(n).toLocaleString("fr-FR");
const cls = () => mk("c_class", "doughnut", {labels: ["Remboursé (0)", "Défaut (1)"], datasets: [{data: R.eda.classes || [R.kpi.sample - R.kpi.risk_clients, R.kpi.risk_clients], backgroundColor: [C.blue, C.gold]}]});
const M = R.clf.models, names = Object.keys(M);
if (PAGE === "index") { cls(); mk("c_rec", "bar", {labels: names, datasets: [{label: "Recall classe 1", data: names.map(n => M[n].recall1), backgroundColor: C.gold}]}, {scales: {y: {min: 0, max: 1}}, plugins: {legend: {display: false}}}); }
if (PAGE === "eda") {
  cls(); const e = R.eda;
  mk("c_hist", "bar", {labels: e.hist.labels, datasets: [{label: "Clients", data: e.hist.counts, backgroundColor: C.blue}]}, {plugins: {legend: {display: false}}});
  mk("c_sector", "bar", {labels: Object.keys(e.sector), datasets: [{label: "MAD", data: Object.values(e.sector), backgroundColor: C.navy}]}, {plugins: {legend: {display: false}}});
  mk("c_hd", "bar", {labels: Object.keys(e.hist_default), datasets: [{label: "% défaut", data: Object.values(e.hist_default), backgroundColor: C.gold}]}, {plugins: {legend: {display: false}}});
  const pt = k => e.scatter.filter(p => p[2] === k).map(p => ({x: p[0], y: p[1]}));
  mk("c_sc", "scatter", {datasets: [{label: "Remboursé", data: pt(0), backgroundColor: C.blue}, {label: "Défaut", data: pt(1), backgroundColor: C.gold}]}, {scales: {x: {title: {display: true, text: "Revenu mensuel (MAD)"}}, y: {title: {display: true, text: "Montant (MAD)"}}}});
  const cols = Object.keys(e.corr); let h = "<table class='heat'><tr><th></th>" + cols.map(c => `<th>${c.slice(0, 8)}</th>`).join("") + "</tr>";
  cols.forEach(a => { h += `<tr><th>${a}</th>` + cols.map(b => { const v = e.corr[a][b]; return `<td style="background:${v >= 0 ? "rgba(36,150,237," : "rgba(229,185,63,"}${Math.abs(v)});color:${Math.abs(v) > .6 ? "#fff" : C.navy}">${v}</td>`; }).join("") + "</tr>"; });
  document.getElementById("heat").innerHTML = h + "</table>";
}
if (PAGE === "preprocessing") mk("c_miss", "bar", {labels: Object.keys(R.prep.missing), datasets: [{label: "Manquantes", data: Object.values(R.prep.missing), backgroundColor: C.blue}]}, {plugins: {legend: {display: false}}});
if (PAGE === "regression") {
  const mx = Math.max(...R.reg.points.flat());
  mk("c_pred", "scatter", {datasets: [{label: "Prédictions", data: R.reg.points.map(p => ({x: p[0], y: p[1]})), backgroundColor: C.blue}, {label: "y = x", type: "line", data: [{x: 0, y: 0}, {x: mx, y: mx}], borderColor: C.gold, pointRadius: 0}]}, {scales: {x: {title: {display: true, text: "Réel (MAD)"}}, y: {title: {display: true, text: "Prédit (MAD)"}}}});
  mk("c_cv", "bar", {labels: R.reg.cv.map((_, i) => "Fold " + (i + 1)), datasets: [{label: "R²", data: R.reg.cv, backgroundColor: C.navy}]}, {plugins: {legend: {display: false}}});
}
if (PAGE === "classification") {
  mk("c_cmp", "bar", {labels: names, datasets: [["f1", "F1 macro", C.navy], ["recall1", "Recall classe 1", C.gold], ["acc", "Accuracy", C.blue]].map(([k, l, c]) => ({label: l, data: names.map(n => M[n][k]), backgroundColor: c}))}, {scales: {y: {min: 0, max: 1}}});
  mk("c_fi", "bar", {labels: R.clf.fi.map(f => f[0]), datasets: [{label: "Importance", data: R.clf.fi.map(f => f[1]), backgroundColor: C.blue}]}, {indexAxis: "y", plugins: {legend: {display: false}}});
  mk("c_loss", "bar", {labels: names, datasets: [{label: "MAD", data: names.map(n => M[n].loss), backgroundColor: C.gold}]}, {plugins: {legend: {display: false}}});
}
// Formulaires : envoi JSON vers /api/predict (pas de réentraînement)
async function send(form, full) {
  const out = document.getElementById("out"); out.className = "res show"; out.textContent = "Calcul en cours…";
  const d = Object.fromEntries(new FormData(form)); d.full = full;
  try {
    const res = await fetch("/api/predict", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(d)});
    const j = await res.json(); if (!res.ok) throw new Error(j.error);
    out.innerHTML = (full ? `<p class="big ${j.risk ? "bad" : "ok"}">${j.risk ? "Risque de défaut élevé" : "Risque de défaut faible"}</p><p>Probabilité estimée de défaut : <b>${(j.proba * 100).toFixed(0)} %</b></p>` : "") + `<p>Montant de crédit estimé : <b>${nf(j.montant)} MAD</b></p>`;
  } catch (err) { out.innerHTML = `<p class="bad">${err.message || "Erreur de calcul."}</p>`; }
}
[["simform", true], ["regform", false]].forEach(([id, full]) => { const f = document.getElementById(id); if (f) f.addEventListener("submit", ev => { ev.preventDefault(); send(f, full); }); });

// === Opening Preloader (First load / Reload only) + Animations ===
(() => {
  const pre = document.getElementById("cs-preloader");
  document.body.classList.add("cs-enter");

  const navEntry = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
  const isReload = navEntry
    ? navEntry.type === "reload"
    : (performance.navigation && performance.navigation.type === 1);

  const isInternalNav = sessionStorage.getItem("cs_internal_nav") === "1";
  if (isInternalNav) {
    sessionStorage.removeItem("cs_internal_nav");
  }

  const showPreloader = isReload || !isInternalNav;

  const hideNow = () => {
    if (!pre) return;
    pre.style.transition = "none";
    pre.classList.add("done");
    requestAnimationFrame(() => {
      pre.style.transition = "";
    });
  };

  const hideSmooth = () => {
    if (pre && !pre.classList.contains("done")) {
      pre.classList.add("done");
    }
  };

  if (!showPreloader) {
    hideNow();
  } else {
    window.addEventListener("load", () => setTimeout(hideSmooth, 750));
    setTimeout(hideSmooth, 2000);
  }

  const items = document.querySelectorAll("main .card, main .note, main .hero");
  items.forEach((el, idx) => {
    el.classList.add("cs-anim");
    el.style.transitionDelay = `${Math.min(idx * 55, 280)}ms`;
  });

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add("show");
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.08 });
    items.forEach((el) => io.observe(el));
  } else {
    items.forEach((el) => el.classList.add("show"));
  }

  document.querySelectorAll("nav.side a[href]").forEach((a) => {
    a.addEventListener("click", (ev) => {
      const href = a.getAttribute("href");
      if (!href || href.startsWith("#") || a.target === "_blank" || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
      ev.preventDefault();
      sessionStorage.setItem("cs_internal_nav", "1");
      document.body.classList.add("cs-leave");
      setTimeout(() => { window.location.href = href; }, 140);
    });
  });

  window.addEventListener("pageshow", () => {
    document.body.classList.remove("cs-leave");
  });
})();
