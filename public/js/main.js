// Graphiques Chart.js (avec transition fluide entre graphiques) + formulaires + interaction barre/sidebar + arrière-plan bancaire léger (bleu foncé & or)
const C = {blue: "#2496ED", navy: "#142B4A", gold: "#E5B93F", grey: "#c9d6e8"};
const mk = (id, type, data, opt = {}) => {
  const e = document.getElementById(id);
  if (e && window.Chart) {
    new Chart(e, {
      type,
      data,
      options: Object.assign({
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          duration: 850,
          easing: "easeOutQuart"
        },
        transitions: {
          active: { animation: { duration: 320 } }
        }
      }, opt)
    });
  }
};
const nf = n => Math.round(n).toLocaleString("fr-FR");
const cls = () => mk("c_class", "doughnut", {labels: ["Remboursé (0)", "Défaut (1)"], datasets: [{data: R.eda.classes || [R.kpi.sample - R.kpi.risk_clients, R.kpi.risk_clients], backgroundColor: [C.navy, C.gold]}]});
const M = R.clf.models, names = Object.keys(M);
if (PAGE === "index") { cls(); mk("c_rec", "bar", {labels: names, datasets: [{label: "Recall classe 1", data: names.map(n => M[n].recall1), backgroundColor: C.gold}]}, {scales: {y: {min: 0, max: 1}}, plugins: {legend: {display: false}}}); }
if (PAGE === "eda") {
  cls(); const e = R.eda;
  mk("c_hist", "bar", {labels: e.hist.labels, datasets: [{label: "Clients", data: e.hist.counts, backgroundColor: C.navy}]}, {plugins: {legend: {display: false}}});
  mk("c_sector", "bar", {labels: Object.keys(e.sector), datasets: [{label: "MAD", data: Object.values(e.sector), backgroundColor: C.gold}]}, {plugins: {legend: {display: false}}});
  mk("c_hd", "bar", {labels: Object.keys(e.hist_default), datasets: [{label: "% défaut", data: Object.values(e.hist_default), backgroundColor: C.navy}]}, {plugins: {legend: {display: false}}});
  const pt = k => e.scatter.filter(p => p[2] === k).map(p => ({x: p[0], y: p[1]}));
  mk("c_sc", "scatter", {datasets: [{label: "Remboursé", data: pt(0), backgroundColor: C.navy}, {label: "Défaut", data: pt(1), backgroundColor: C.gold}]}, {scales: {x: {title: {display: true, text: "Revenu mensuel (MAD)"}}, y: {title: {display: true, text: "Montant (MAD)"}}}});
  const cols = Object.keys(e.corr); let h = "<table class='heat'><tr><th></th>" + cols.map(c => `<th>${c.slice(0, 8)}</th>`).join("") + "</tr>";
  cols.forEach(a => { h += `<tr><th>${a}</th>` + cols.map(b => { const v = e.corr[a][b]; return `<td style="background:${v >= 0 ? "rgba(20,43,74," : "rgba(229,185,63,"}${Math.abs(v) * 0.72});color:${Math.abs(v) > .6 ? "#fff" : C.navy}">${v}</td>`; }).join("") + "</tr>"; });
  document.getElementById("heat").innerHTML = h + "</table>";
}
if (PAGE === "preprocessing") mk("c_miss", "bar", {labels: Object.keys(R.prep.missing), datasets: [{label: "Manquantes", data: Object.values(R.prep.missing), backgroundColor: C.navy}]}, {plugins: {legend: {display: false}}});
if (PAGE === "regression") {
  const mx = Math.max(...R.reg.points.flat());
  mk("c_pred", "scatter", {datasets: [{label: "Prédictions", data: R.reg.points.map(p => ({x: p[0], y: p[1]})), backgroundColor: C.navy}, {label: "y = x", type: "line", data: [{x: 0, y: 0}, {x: mx, y: mx}], borderColor: C.gold, pointRadius: 0}]}, {scales: {x: {title: {display: true, text: "Réel (MAD)"}}, y: {title: {display: true, text: "Prédit (MAD)"}}}});
  mk("c_cv", "bar", {labels: R.reg.cv.map((_, i) => "Fold " + (i + 1)), datasets: [{label: "R²", data: R.reg.cv, backgroundColor: C.gold}]}, {plugins: {legend: {display: false}}});
}
if (PAGE === "classification") {
  mk("c_cmp", "bar", {labels: names, datasets: [["f1", "F1 macro", C.navy], ["recall1", "Recall classe 1", C.gold], ["acc", "Accuracy", C.blue]].map(([k, l, c]) => ({label: l, data: names.map(n => M[n][k]), backgroundColor: c}))}, {scales: {y: {min: 0, max: 1}}});
  mk("c_fi", "bar", {labels: R.clf.fi.map(f => f[0]), datasets: [{label: "Importance", data: R.clf.fi.map(f => f[1]), backgroundColor: C.navy}]}, {indexAxis: "y", plugins: {legend: {display: false}}});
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

// === Opening Preloader (First load / Reload only) + Animations + Responsive + Interactive Credit Bar ===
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
    el.style.transitionDelay = `${Math.min(idx * 70, 340)}ms`;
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

  // Menu tiroir responsive mobile / tablette
  const burger = document.getElementById("cs-burger");
  const backdrop = document.getElementById("cs-nav-backdrop");
  const setDrawer = (open) => {
    document.body.classList.toggle("cs-drawer-open", open);
    if (burger) burger.setAttribute("aria-expanded", open ? "true" : "false");
  };
  if (burger) burger.addEventListener("click", () => setDrawer(!document.body.classList.contains("cs-drawer-open")));
  if (backdrop) backdrop.addEventListener("click", () => setDrawer(false));
  document.querySelectorAll("nav.side a").forEach(a => a.addEventListener("click", () => setDrawer(false)));

  // Barre supérieure & sidebar interactives
  const topBar = document.getElementById("cs-top-bar");
  const sidebar = document.getElementById("cs-sidebar");
  const fluxBtn = document.getElementById("cs-flux-btn");
  const bankPill = document.getElementById("cs-bank-pill");
  const bankStatus = document.getElementById("cs-bank-status");
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (topBar && !reduced) {
    topBar.addEventListener("pointermove", (e) => {
      const r = topBar.getBoundingClientRect();
      topBar.style.setProperty("--mx", (((e.clientX - r.left) / Math.max(1, r.width)) * 100).toFixed(1) + "%");
      topBar.style.setProperty("--my", (((e.clientY - r.top) / Math.max(1, r.height)) * 100).toFixed(1) + "%");
    });
  }
  if (sidebar && !reduced) {
    sidebar.addEventListener("pointermove", (e) => {
      const r = sidebar.getBoundingClientRect();
      sidebar.style.setProperty("--sy", (((e.clientY - r.top) / Math.max(1, r.height)) * 100).toFixed(1) + "%");
    });
  }

  const states = [
    "Crédit & Risque • Actif",
    "Dossiers Bancaires • Analysés",
    "Mensualités & Ratio • Live",
    "Prévention Défaut • Prêt"
  ];
  let sIdx = 0;
  function pulseBank() {
    sIdx = (sIdx + 1) % states.length;
    if (bankStatus) bankStatus.textContent = states[sIdx];
    if (topBar) {
      topBar.classList.remove("cs-bar-pulse");
      void topBar.offsetWidth;
      topBar.classList.add("cs-bar-pulse");
    }
    window.dispatchEvent(new CustomEvent("creditsmart:bankpulse"));
  }
  if (fluxBtn) fluxBtn.addEventListener("click", pulseBank);
  if (bankPill) bankPill.addEventListener("click", pulseBank);
})();

// === Arrière-plan bancaire léger & réaliste (bleu foncé #142B4A & or #E5B93F) ===
(() => {
  const canvas = document.getElementById("cs-bank-bg");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let px = 0.65, py = 0.35, scrollP = 0, flux = 0;

  window.addEventListener("pointermove", (e) => {
    px = e.clientX / Math.max(1, window.innerWidth);
    py = e.clientY / Math.max(1, window.innerHeight);
  }, { passive: true });

  window.addEventListener("scroll", () => {
    const maxS = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    scrollP = Math.min(1, Math.max(0, window.scrollY / maxS));
  }, { passive: true });

  window.addEventListener("creditsmart:bankpulse", () => {
    flux = 1.0;
  });

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener("resize", resize);

  const elements = [
    { kind: "banknote", rx: 0.27, ry: 0.24, speed: 0.38, phase: 0.3, denom: "200 MAD" },
    { kind: "card", rx: 0.81, ry: 0.26, speed: 0.34, phase: 1.5, tone: "navy" },
    { kind: "banknote", rx: 0.32, ry: 0.76, speed: 0.36, phase: 2.7, denom: "100 MAD" },
    { kind: "card", rx: 0.83, ry: 0.72, speed: 0.32, phase: 4.0, tone: "gold" }
  ];

  function drawBanknote(x, y, angle, denom) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    ctx.fillStyle = "rgba(255, 255, 255, 0.38)";
    ctx.strokeStyle = "rgba(20, 43, 74, 0.14)";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(-72, -38, 144, 76, 8);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "rgba(229, 185, 63, 0.26)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-64, -30, 128, 60, 5);
    ctx.stroke();

    ctx.fillStyle = "rgba(229, 185, 63, 0.14)";
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(20, 43, 74, 0.32)";
    ctx.font = "700 11px Segoe UI, sans-serif";
    ctx.fillText(denom, -54, -12);
    ctx.fillText(denom, 14, 22);

    ctx.restore();
  }

  function drawCreditCard(x, y, angle, tone) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    ctx.fillStyle = tone === "navy" ? "rgba(20, 43, 74, 0.08)" : "rgba(229, 185, 63, 0.11)";
    ctx.strokeStyle = tone === "navy" ? "rgba(20, 43, 74, 0.16)" : "rgba(229, 185, 63, 0.28)";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(-62, -39, 124, 78, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "rgba(229, 185, 63, 0.34)";
    ctx.beginPath();
    ctx.roundRect(-46, -18, 22, 16, 3);
    ctx.fill();

    ctx.fillStyle = "rgba(20, 43, 74, 0.18)";
    ctx.fillRect(-46, 9, 54, 4.5);
    ctx.fillRect(16, 9, 30, 4.5);
    ctx.fillRect(-46, 20, 70, 3.5);

    ctx.restore();
  }

  let t = 0;
  function frame() {
    if (!reduced) t += 0.011 * (1 + flux * 1.4);
    const w = window.innerWidth;
    const h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.strokeStyle = "rgba(229, 185, 63, 0.24)";
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    const segs = 64;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const sx = u * w;
      const amort = Math.pow(1 - u, 1.3);
      const ripple = Math.sin(u * Math.PI * 3 + t + px * 2) * (8 + flux * 10);
      const sy = h * (0.26 + scrollP * 0.25) + (1 - amort) * (h * 0.38) + ripple;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    ctx.restore();

    elements.forEach((el) => {
      const dx = Math.cos(t * el.speed + el.phase) * 13 + (px - 0.5) * 22;
      const dy = Math.sin(t * el.speed + el.phase) * 10 + (py - 0.5) * 16 - scrollP * 30;
      const cx = el.rx * w + dx;
      const cy = el.ry * h + dy;
      const rot = Math.sin(t * 0.65 + el.phase) * 0.07;

      if (el.kind === "banknote") {
        drawBanknote(cx, cy, rot, el.denom);
      } else {
        drawCreditCard(cx, cy, rot, el.tone);
      }
    });

    flux = Math.max(0, flux - 0.02);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
