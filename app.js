const STORAGE_KEY = "avicola-erp-v1";

function uid() {
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

const modules = [
  ["dashboard", "Dashboard"],
  ["aves", "Gallinas"],
  ["produccion", "Produccion"],
  ["sanidad", "Sanidad"],
  ["vacunas", "Vacunacion"],
  ["inventario", "Inventarios"],
  ["cuidadores", "Cuidadores"],
  ["reportes", "Reportes"]
];

const initialData = {
  hens: [],
  production: [],
  health: [],
  vaccines: [],
  meds: [],
  feed: [],
  caregivers: [
    { id: uid(), name: "Cuidador 1", role: "Operaciones", shift: "Matutino", activities: "Alimentacion, limpieza, recoleccion" },
    { id: uid(), name: "Cuidador 2", role: "Sanidad y apoyo", shift: "Vespertino", activities: "Revision sanitaria, inventarios, registros" }
  ],
  movements: []
};

let state = loadState();
let currentView = "dashboard";

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved ? JSON.parse(saved) : structuredClone(initialData);
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function iso(date) {
  return date.toISOString().slice(0, 10);
}

function offsetDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return iso(d);
}

function metrics() {
  const active = state.hens.filter(h => h.health !== "Baja").length;
  const quarantine = state.hens.filter(h => h.health === "Cuarentena").length;
  const down = state.hens.filter(h => h.health === "Baja").length;
  const today = iso(new Date());
  const dayEggs = sum(state.production.filter(p => p.date === today), "eggs");
  const weekEggs = sumSince(7);
  const monthEggs = sumSince(30);
  const posture = active ? Math.round((dayEggs / active) * 100) : 0;
  const mortality = state.hens.length ? Math.round((down / state.hens.length) * 100) : 0;
  const feedDaily = sum(state.feed, "daily");
  return { active, quarantine, down, dayEggs, weekEggs, monthEggs, posture, mortality, feedDaily };
}

function sum(rows, key) {
  return rows.reduce((total, row) => total + Number(row[key] || 0), 0);
}

function sumSince(days) {
  const start = new Date();
  start.setDate(start.getDate() - days + 1);
  return sum(state.production.filter(p => new Date(p.date) >= start), "eggs");
}

function renderNav() {
  const nav = document.querySelector("#nav");
  nav.innerHTML = modules.map(([id, label]) => `<button data-view="${id}" class="${id === currentView ? "active" : ""}">${label}</button>`).join("");
  nav.querySelectorAll("button").forEach(btn => btn.addEventListener("click", () => switchView(btn.dataset.view)));
}

function switchView(view) {
  currentView = view;
  document.querySelector(".sidebar").classList.remove("open");
  render();
}

function render() {
  renderNav();
  const activeModule = modules.find(([id]) => id === currentView);
  document.querySelector("#pageTitle").textContent = activeModule[1];
  const m = metrics();
  document.querySelector("#stripMetric").textContent = `${m.active} gallinas activas`;
  document.querySelector("#stripText").textContent = `${m.dayEggs} huevos hoy, ${m.weekEggs} en la semana y ${m.feedDaily} kg de alimento diario.`;
  renderAlerts();
  const view = document.querySelector("#view");
  view.innerHTML = views[currentView]();
  bindCommonForms(view);
  if (currentView === "dashboard") drawDashboardCharts();
}

function renderAlerts() {
  const m = metrics();
  const alerts = [];
  if (m.mortality >= 8) alerts.push(["danger", "Mortalidad alta", `La mortalidad acumulada es de ${m.mortality}%. Revisar bajas y causas.`]);
  if (m.posture < 70 && m.active) alerts.push(["warn", "Postura baja", `El porcentaje estimado de postura de hoy es ${m.posture}%.`]);
  state.vaccines.filter(v => daysUntil(v.next) <= 15).forEach(v => alerts.push(["warn", "Vacuna proxima", `${v.vaccine} vence o se aplica el ${v.next}.`]));
  state.meds.filter(x => daysUntil(x.expiry) <= 30 || stock(x) <= Number(x.min)).forEach(x => alerts.push(["warn", "Medicamento critico", `${x.product}: ${stock(x)} unidades, caduca ${x.expiry}.`]));
  state.feed.filter(x => stock(x) <= Number(x.min)).forEach(x => alerts.push(["danger", "Alimento bajo", `${x.type}: ${stock(x)} kg disponibles.`]));
  if (!alerts.length) alerts.push(["ok", "Operacion estable", "No hay alertas criticas con los datos actuales."]);
  document.querySelector("#alerts").innerHTML = alerts.slice(0, 5).map(([level, title, text]) => `
    <article class="alert" data-level="${level}"><strong>${title}</strong><span>${text}</span></article>
  `).join("");
}

function daysUntil(date) {
  return Math.ceil((new Date(date) - new Date()) / 86400000);
}

function stock(item) {
  return Number(item.inQty || 0) - Number(item.outQty || 0);
}

const views = {
  dashboard() {
    const m = metrics();
    return `
      <div class="grid kpi-grid">
        ${kpi("Gallinas registradas", state.hens.length, "Anillos unicos")}
        ${kpi("Activas", m.active, `${m.quarantine} en cuarentena`)}
        ${kpi("Huevos hoy", m.dayEggs, `${m.posture}% postura`)}
        ${kpi("Produccion mensual", m.monthEggs, `${m.weekEggs} esta semana`)}
        ${kpi("Mortalidad", `${m.mortality}%`, `${m.down} bajas auditadas`)}
        ${kpi("Alimento diario", `${m.feedDaily} kg`, "Consumo registrado")}
        ${kpi("Vacunas proximas", state.vaccines.filter(v => daysUntil(v.next) <= 30).length, "30 dias")}
        ${kpi("Medicamentos criticos", state.meds.filter(x => daysUntil(x.expiry) <= 30 || stock(x) <= Number(x.min)).length, "Inventario y caducidad")}
      </div>
      <div class="grid two-col" style="margin-top:16px">
        <section class="panel">
          <h2>Produccion historica</h2>
          <canvas id="productionChart" class="chart" height="280"></canvas>
        </section>
        <section class="panel">
          <h2>Semaforo operativo</h2>
          <div class="mini-list">
            ${semaphore("Postura", m.posture >= 75 ? "ok" : m.posture >= 55 ? "warn" : "danger", `${m.posture}%`)}
            ${semaphore("Sanidad", m.quarantine ? "warn" : "ok", `${m.quarantine} en cuarentena`)}
            ${semaphore("Alimento", state.feed.some(x => stock(x) <= Number(x.min)) ? "danger" : "ok", "Inventario actualizado")}
            ${semaphore("Medicamentos", state.meds.some(x => daysUntil(x.expiry) <= 30) ? "warn" : "ok", "Caducidad controlada")}
          </div>
        </section>
      </div>
      <div class="grid two-col" style="margin-top:16px">
        <section class="panel">
          <h2>Top 10 gallinas productivas</h2>
          ${rankingTable()}
        </section>
        <section class="panel">
          <h2>Proximas vacunas</h2>
          ${miniList(state.vaccines.sort((a,b) => new Date(a.next) - new Date(b.next)).slice(0, 5), v => `<strong>${v.vaccine}</strong><span>${v.next} · ${v.lot} · ${v.hens}</span>`)}
        </section>
      </div>`;
  },
  aves() {
    return `
      <section class="panel">
        <div class="toolbar">
          <h2>Identificacion individual</h2>
          <input class="search" id="henSearch" placeholder="Buscar por anillo, lote o raza">
        </div>
        <form class="form-grid" data-form="hen">
          <label>Anillo<input name="ring" placeholder="G0001" required></label>
          <label>Fecha nacimiento<input name="birth" type="date" required></label>
          <label>Fecha ingreso<input name="entry" type="date" required></label>
          <label>Lote<input name="lot" placeholder="Lote A" required></label>
          <label>Raza<input name="breed" placeholder="Hy-Line Brown"></label>
          <label>Peso inicial kg<input name="initialWeight" type="number" step="0.01"></label>
          <label>Peso actual kg<input name="currentWeight" type="number" step="0.01"></label>
          <label>Estado sanitario<select name="health"><option>Sana</option><option>Cuarentena</option><option>Baja</option></select></label>
          <label>Estado productivo<select name="productive"><option>Activa</option><option>Baja postura</option><option>Sin postura</option><option>Inactiva</option></select></label>
          <label>Ubicacion<input name="location" placeholder="Galpon Norte"></label>
          <label class="span-2">Observaciones<input name="notes" placeholder="Notas de manejo"></label>
          <div class="form-actions"><button class="primary-btn">Registrar gallina</button></div>
        </form>
      </section>
      <section class="panel" style="margin-top:16px">
        ${hensTable(state.hens)}
      </section>
      <section class="panel" style="margin-top:16px">
        <h2>Altas y bajas auditadas</h2>
        <form class="form-grid" data-form="movement">
          <label>Fecha<input name="date" type="date" value="${iso(new Date())}"></label>
          <label>Hora<input name="time" type="time"></label>
          <label>Tipo<select name="type"><option>Alta</option><option>Baja</option></select></label>
          <label>Causa<select name="cause"><option>Compra</option><option>Nacimiento</option><option>Transferencia</option><option>Muerte</option><option>Enfermedad</option><option>Depredador</option><option>Venta</option><option>Sacrificio</option><option>Robo</option><option>Otra</option></select></label>
          <label>Responsable<input name="responsible" placeholder="Cuidador 1"></label>
          <label>Cantidad<input name="qty" type="number" min="1" value="1"></label>
          <label class="span-2">Motivo / evidencia<input name="notes" placeholder="Descripcion o referencia fotografica"></label>
          <div class="form-actions"><button class="primary-btn">Guardar movimiento</button></div>
        </form>
        ${movementsTable()}
      </section>`;
  },
  produccion() {
    return `
      <section class="panel">
        <h2>Control diario de huevo</h2>
        <form class="form-grid" data-form="production">
          <label>Fecha<input name="date" type="date" value="${iso(new Date())}" required></label>
          <label>Registro por<select name="scope"><option>Lote</option><option>Gallina</option></select></label>
          <label>Anillo o lote<input name="target" placeholder="G0001 o Lote A" required></label>
          <label>Cantidad huevos<input name="eggs" type="number" min="0" required></label>
          <label>Responsable<input name="responsible" placeholder="Cuidador 1"></label>
          <label class="span-2">Observaciones<input name="notes"></label>
          <div class="form-actions"><button class="primary-btn">Registrar produccion</button></div>
        </form>
      </section>
      <div class="grid two-col" style="margin-top:16px">
        <section class="panel">
          <h2>Tendencia</h2>
          <canvas id="productionChart" class="chart" height="280"></canvas>
        </section>
        <section class="panel">
          <h2>Hallazgos</h2>
          ${productionInsights()}
        </section>
      </div>
      <section class="panel" style="margin-top:16px">${productionTable()}</section>`;
  },
  sanidad() {
    return `
      <section class="panel">
        <h2>Historial medico individual</h2>
        <form class="form-grid" data-form="health">
          <label>Fecha<input name="date" type="date" value="${iso(new Date())}"></label>
          <label>Anillo<input name="ring" placeholder="G0001" required></label>
          <label>Diagnostico<input name="diagnosis" required></label>
          <label>Tratamiento<input name="treatment"></label>
          <label>Veterinario<input name="vet"></label>
          <label>Estado<select name="status"><option>En seguimiento</option><option>Recuperada</option><option>Cuarentena</option><option>Baja</option></select></label>
          <div class="form-actions"><button class="primary-btn">Agregar evento</button></div>
        </form>
      </section>
      <section class="panel" style="margin-top:16px">${genericTable(state.health, ["date","ring","diagnosis","treatment","vet","status"])}</section>`;
  },
  vacunas() {
    return `
      <section class="panel">
        <h2>Calendario sanitario</h2>
        <form class="form-grid" data-form="vaccine">
          <label>Vacuna<input name="vaccine" required></label>
          <label>Fecha aplicacion<input name="date" type="date" value="${iso(new Date())}"></label>
          <label>Proxima aplicacion<input name="next" type="date" required></label>
          <label>Dosis<input name="dose" placeholder="0.5 ml"></label>
          <label>Responsable<input name="responsible"></label>
          <label>Lote<input name="lot"></label>
          <label class="span-2">Gallinas involucradas<input name="hens" placeholder="G0001-G0020"></label>
          <div class="form-actions"><button class="primary-btn">Registrar vacuna</button></div>
        </form>
      </section>
      <section class="panel" style="margin-top:16px">${genericTable(state.vaccines, ["vaccine","date","next","dose","responsible","lot","hens"])}</section>`;
  },
  inventario() {
    return `
      <div class="grid two-col">
        <section class="panel">
          <h2>Medicamentos y antibioticos</h2>
          <form class="form-grid" data-form="med">
            <label>Producto<input name="product" required></label>
            <label>Marca<input name="brand"></label>
            <label>Lote<input name="lot"></label>
            <label>Compra<input name="buyDate" type="date"></label>
            <label>Caducidad<input name="expiry" type="date" required></label>
            <label>Entradas<input name="inQty" type="number" value="0"></label>
            <label>Salidas<input name="outQty" type="number" value="0"></label>
            <label>Minimo<input name="min" type="number" value="1"></label>
            <div class="form-actions"><button class="primary-btn">Guardar</button></div>
          </form>
          ${inventoryCards(state.meds, true)}
        </section>
        <section class="panel">
          <h2>Alimento</h2>
          <form class="form-grid" data-form="feed">
            <label>Tipo<input name="type" required></label>
            <label>Proveedor<input name="supplier"></label>
            <label>Entradas kg<input name="inQty" type="number" value="0"></label>
            <label>Salidas kg<input name="outQty" type="number" value="0"></label>
            <label>Minimo kg<input name="min" type="number" value="20"></label>
            <label>Consumo diario kg<input name="daily" type="number" value="0"></label>
            <div class="form-actions"><button class="primary-btn">Guardar</button></div>
          </form>
          ${inventoryCards(state.feed, false)}
        </section>
      </div>`;
  },
  cuidadores() {
    return `
      <section class="panel">
        <h2>Control de cuidadores</h2>
        <form class="form-grid" data-form="caregiver">
          <label>Nombre<input name="name" required></label>
          <label>Puesto<input name="role"></label>
          <label>Turno<select name="shift"><option>Matutino</option><option>Vespertino</option><option>Nocturno</option><option>Mixto</option></select></label>
          <label class="span-2">Actividades<input name="activities" placeholder="Alimentacion, limpieza, vacunacion"></label>
          <div class="form-actions"><button class="primary-btn">Guardar cuidador</button></div>
        </form>
      </section>
      <section class="panel" style="margin-top:16px">
        <div class="grid three-col">
          ${state.caregivers.map(c => `<article class="mini-row"><strong>${c.name}</strong><span>${c.role} · ${c.shift}</span><p>${c.activities || ""}</p><div class="progress"><div style="width:${caregiverScore(c)}%"></div></div><span>${caregiverScore(c)}% productividad estimada</span></article>`).join("")}
        </div>
      </section>`;
  },
  reportes() {
    const m = metrics();
    return `
      <section class="panel">
        <h2>Reportes automaticos</h2>
        <div class="grid kpi-grid">
          ${kpi("Diario", `${m.dayEggs} huevos`, `${m.feedDaily} kg alimento`)}
          ${kpi("Semanal", `${m.weekEggs} huevos`, "Produccion acumulada")}
          ${kpi("Mensual", `${m.monthEggs} huevos`, `${m.posture}% postura hoy`)}
          ${kpi("Anual", sum(state.production, "eggs"), "Historico capturado")}
        </div>
        <div class="toolbar" style="margin-top:16px">
          <button class="primary-btn" onclick="exportPdf()">Exportar PDF</button>
          <button class="ghost-btn" onclick="window.print()">Imprimir / PDF</button>
          <button class="ghost-btn" onclick="downloadJson()">Respaldo JSON</button>
        </div>
      </section>
      <section class="panel" style="margin-top:16px">
        <h2>Resumen ejecutivo</h2>
        <p>La granja cuenta con ${state.hens.length} aves registradas, ${m.active} activas, ${m.quarantine} en cuarentena y ${m.down} bajas. La produccion mensual acumulada es de ${m.monthEggs} huevos.</p>
        ${productionInsights()}
      </section>`;
  }
};

function kpi(label, value, helper) {
  return `<article class="kpi-card"><span>${label}</span><strong>${value}</strong><small>${helper}</small></article>`;
}

function semaphore(label, level, value) {
  return `<div class="mini-row"><strong>${label}</strong><span class="status ${level}">${value}</span></div>`;
}

function miniList(rows, renderRow) {
  if (!rows.length) return `<p>No hay registros.</p>`;
  return `<div class="mini-list">${rows.map(row => `<article class="mini-row">${renderRow(row)}</article>`).join("")}</div>`;
}

function hensTable(rows) {
  return `<div class="table-wrap"><table><thead><tr><th>Anillo</th><th>Lote</th><th>Raza</th><th>Sanidad</th><th>Produccion</th><th>Ubicacion</th><th>Peso</th><th>Historial</th></tr></thead><tbody>
    ${rows.map(h => `<tr><td><strong>${h.ring}</strong></td><td>${h.lot}</td><td>${h.breed || ""}</td><td><span class="status ${statusLevel(h.health)}">${h.health}</span></td><td>${h.productive}</td><td>${h.location || ""}</td><td>${h.currentWeight || "-"} kg</td><td>${eventsFor(h.ring)} eventos</td></tr>`).join("")}
  </tbody></table></div>`;
}

function statusLevel(value) {
  if (value === "Baja") return "danger";
  if (value === "Cuarentena" || value === "Baja postura") return "warn";
  return "ok";
}

function eventsFor(ring) {
  return state.health.filter(x => x.ring === ring).length + state.production.filter(x => x.target === ring).length;
}

function productionTable() {
  return genericTable(state.production.slice().sort((a,b) => b.date.localeCompare(a.date)), ["date","scope","target","eggs","responsible","notes"]);
}

function movementsTable() {
  return genericTable(state.movements.slice().sort((a,b) => b.date.localeCompare(a.date)), ["date","time","type","cause","responsible","qty","notes"]);
}

function genericTable(rows, keys) {
  if (!rows.length) return `<p>No hay registros.</p>`;
  return `<div class="table-wrap"><table><thead><tr>${keys.map(k => `<th>${labelFor(k)}</th>`).join("")}</tr></thead><tbody>
    ${rows.map(row => `<tr>${keys.map(k => `<td>${row[k] ?? ""}</td>`).join("")}</tr>`).join("")}
  </tbody></table></div>`;
}

function labelFor(key) {
  const labels = { date: "Fecha", ring: "Anillo", diagnosis: "Diagnostico", treatment: "Tratamiento", vet: "Veterinario", status: "Estado", vaccine: "Vacuna", next: "Proxima", dose: "Dosis", responsible: "Responsable", lot: "Lote", hens: "Gallinas", scope: "Tipo", target: "Objetivo", eggs: "Huevos", notes: "Notas", time: "Hora", type: "Tipo", cause: "Causa", qty: "Cantidad" };
  return labels[key] || key;
}

function rankingTable() {
  const byHen = new Map();
  state.production.filter(p => p.scope === "Gallina").forEach(p => byHen.set(p.target, (byHen.get(p.target) || 0) + Number(p.eggs || 0)));
  const rows = state.hens.map(h => ({ ...h, eggs: byHen.get(h.ring) || 0 })).sort((a,b) => b.eggs - a.eggs).slice(0, 10);
  if (!rows.length) return `<p>No hay gallinas registradas.</p>`;
  return `<div class="table-wrap"><table><thead><tr><th>Anillo</th><th>Huevos</th><th>Promedio mensual</th><th>Edad</th><th>Lote</th></tr></thead><tbody>
    ${rows.map(h => `<tr><td><strong>${h.ring}</strong></td><td>${h.eggs}</td><td>${Math.round(h.eggs / 12)}</td><td>${ageMonths(h.birth)} meses</td><td>${h.lot}</td></tr>`).join("")}
  </tbody></table></div>`;
}

function ageMonths(birth) {
  if (!birth) return "-";
  const diff = Date.now() - new Date(birth);
  return Math.max(0, Math.floor(diff / 2629800000));
}

function productionInsights() {
  const byMonth = {};
  state.production.forEach(p => {
    const key = p.date.slice(0, 7);
    byMonth[key] = (byMonth[key] || 0) + Number(p.eggs || 0);
  });
  const months = Object.entries(byMonth).sort((a,b) => b[1] - a[1]);
  const high = months[0] || ["-", 0];
  const low = months[months.length - 1] || ["-", 0];
  const lowHens = state.hens.filter(h => ["Baja postura", "Sin postura"].includes(h.productive));
  return `<div class="mini-list">
    <article class="mini-row"><strong>Mes con mayor produccion</strong><span>${high[0]} · ${high[1]} huevos</span></article>
    <article class="mini-row"><strong>Mes con menor produccion</strong><span>${low[0]} · ${low[1]} huevos</span></article>
    <article class="mini-row"><strong>Gallinas con baja productividad</strong><span>${lowHens.length} detectadas</span></article>
    <article class="mini-row"><strong>Gallinas sin postura individual</strong><span>${state.hens.filter(h => !state.production.some(p => p.target === h.ring)).length} sin registro por anillo</span></article>
  </div>`;
}

function inventoryCards(rows, meds) {
  if (!rows.length) return `<p>No hay registros.</p>`;
  return `<div class="mini-list" style="margin-top:14px">${rows.map(item => {
    const available = stock(item);
    const level = available <= Number(item.min) ? "danger" : meds && daysUntil(item.expiry) <= 30 ? "warn" : "ok";
    return `<article class="mini-row"><strong>${item.product || item.type}</strong><span>${item.brand || item.supplier || ""}</span><span class="status ${level}">${available} disponibles</span>${meds ? `<p>Caducidad: ${item.expiry}</p>` : `<p>Consumo diario: ${item.daily || 0} kg</p>`}</article>`;
  }).join("")}</div>`;
}

function caregiverScore(c) {
  const totalActivities = (c.activities || "").split(",").filter(Boolean).length;
  const related = state.production.filter(p => p.responsible === c.name).length + state.vaccines.filter(v => v.responsible === c.name).length;
  return Math.min(100, 55 + totalActivities * 8 + related * 5);
}

function bindCommonForms(root) {
  root.querySelectorAll("form[data-form]").forEach(form => {
    form.addEventListener("submit", event => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form).entries());
      Object.keys(data).forEach(key => {
        if (["eggs","inQty","outQty","min","daily","qty","initialWeight","currentWeight"].includes(key)) data[key] = Number(data[key] || 0);
      });
      data.id = uid();
      const target = {
        hen: "hens",
        production: "production",
        health: "health",
        vaccine: "vaccines",
        med: "meds",
        feed: "feed",
        caregiver: "caregivers",
        movement: "movements"
      }[form.dataset.form];
      if (target === "hens" && state.hens.some(h => h.ring === data.ring)) {
        alert("Ese anillo ya existe.");
        return;
      }
      state[target].push(data);
      saveState();
      render();
    });
  });
  const search = root.querySelector("#henSearch");
  if (search) {
    search.addEventListener("input", () => {
      const q = search.value.toLowerCase();
      const rows = state.hens.filter(h => [h.ring, h.lot, h.breed, h.location].join(" ").toLowerCase().includes(q));
      root.querySelector(".panel + .panel").innerHTML = hensTable(rows);
    });
  }
  if (currentView === "produccion") drawDashboardCharts();
}

function drawDashboardCharts() {
  const canvas = document.querySelector("#productionChart");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const rect = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  canvas.width = rect.width * ratio;
  canvas.height = 280 * ratio;
  ctx.scale(ratio, ratio);
  ctx.clearRect(0, 0, rect.width, 280);
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - i));
    const key = iso(d);
    return { label: key.slice(5), value: sum(state.production.filter(p => p.date === key), "eggs") };
  });
  const max = Math.max(10, ...days.map(d => d.value));
  const w = rect.width;
  const h = 250;
  ctx.strokeStyle = "#d9ddd1";
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const y = 20 + (i * h / 4);
    ctx.beginPath();
    ctx.moveTo(34, y);
    ctx.lineTo(w - 14, y);
    ctx.stroke();
  }
  ctx.beginPath();
  days.forEach((d, i) => {
    const x = 42 + i * ((w - 70) / Math.max(1, days.length - 1));
    const y = 20 + h - (d.value / max) * h;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = "#2f6f55";
  ctx.lineWidth = 3;
  ctx.stroke();
  days.forEach((d, i) => {
    const x = 42 + i * ((w - 70) / Math.max(1, days.length - 1));
    const y = 20 + h - (d.value / max) * h;
    ctx.fillStyle = "#f6c85f";
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#647067";
    ctx.font = "11px system-ui";
    ctx.fillText(d.label, x - 14, 278);
  });
}

function exportPdf() {
  const m = metrics();
  const alerts = buildAlertLines();
  const lines = [
    "Avicola ERP - Reporte operativo",
    `Generado: ${new Date().toLocaleString("es-MX")}`,
    "",
    "Resumen general",
    `Gallinas registradas: ${state.hens.length}`,
    `Gallinas activas: ${m.active}`,
    `Gallinas en cuarentena: ${m.quarantine}`,
    `Gallinas dadas de baja: ${m.down}`,
    `Produccion de huevo hoy: ${m.dayEggs}`,
    `Produccion semanal: ${m.weekEggs}`,
    `Produccion mensual: ${m.monthEggs}`,
    `Porcentaje de postura: ${m.posture}%`,
    `Mortalidad acumulada: ${m.mortality}%`,
    `Consumo diario de alimento: ${m.feedDaily} kg`,
    "",
    "Alertas principales",
    ...(alerts.length ? alerts : ["Sin alertas criticas con los datos actuales."]),
    "",
    "Gallinas registradas",
    ...state.hens.slice(0, 40).map(h => `${h.ring} | ${h.lot || "-"} | ${h.breed || "-"} | ${h.health || "-"} | ${h.productive || "-"} | ${h.location || "-"}`),
    state.hens.length > 40 ? `... ${state.hens.length - 40} gallinas adicionales` : "",
    "",
    "Produccion reciente",
    ...state.production.slice(-25).reverse().map(p => `${p.date} | ${p.scope}: ${p.target} | ${p.eggs} huevos | ${p.responsible || "-"}`),
    "",
    "Vacunacion",
    ...state.vaccines.slice(0, 25).map(v => `${v.vaccine} | aplicada ${v.date || "-"} | proxima ${v.next || "-"} | ${v.lot || "-"} | ${v.hens || "-"}`),
    "",
    "Medicamentos",
    ...state.meds.slice(0, 25).map(x => `${x.product} | existencia ${stock(x)} | caducidad ${x.expiry || "-"} | minimo ${x.min || 0}`),
    "",
    "Alimento",
    ...state.feed.slice(0, 25).map(x => `${x.type} | existencia ${stock(x)} kg | consumo diario ${x.daily || 0} kg | proveedor ${x.supplier || "-"}`),
    "",
    "Cuidadores",
    ...state.caregivers.map(c => `${c.name} | ${c.role || "-"} | ${c.shift || "-"} | ${c.activities || "-"}`)
  ].filter(line => line !== "");

  downloadPdf("reporte-avicola.pdf", createPdf(lines));
}

function buildAlertLines() {
  const m = metrics();
  const alerts = [];
  if (m.mortality >= 8) alerts.push(`Mortalidad alta: ${m.mortality}%. Revisar bajas y causas.`);
  if (m.posture < 70 && m.active) alerts.push(`Postura baja: ${m.posture}%.`);
  state.vaccines.filter(v => daysUntil(v.next) <= 15).forEach(v => alerts.push(`Vacuna proxima: ${v.vaccine} el ${v.next}.`));
  state.meds.filter(x => daysUntil(x.expiry) <= 30 || stock(x) <= Number(x.min)).forEach(x => alerts.push(`Medicamento critico: ${x.product}, existencia ${stock(x)}, caduca ${x.expiry}.`));
  state.feed.filter(x => stock(x) <= Number(x.min)).forEach(x => alerts.push(`Alimento bajo: ${x.type}, existencia ${stock(x)} kg.`));
  return alerts;
}

function createPdf(sourceLines) {
  const pageWidth = 612;
  const pageHeight = 792;
  const left = 46;
  const top = 746;
  const lineHeight = 14;
  const maxChars = 86;
  const lines = sourceLines.flatMap(line => wrapPdfLine(line, maxChars));
  const pages = [];
  for (let i = 0; i < lines.length; i += 48) pages.push(lines.slice(i, i + 48));

  const objects = [];
  const addObject = body => {
    objects.push(body);
    return objects.length;
  };

  const catalogId = addObject("<< /Type /Catalog /Pages 2 0 R >>");
  const pagesId = addObject("");
  const fontId = addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const pageIds = [];

  pages.forEach(pageLines => {
    const content = [
      "BT",
      `/F1 10 Tf`,
      `${lineHeight} TL`,
      `${left} ${top} Td`,
      ...pageLines.map((line, index) => `${index ? "T*" : ""} (${pdfEscape(line)}) Tj`),
      "ET"
    ].join("\n");
    const contentId = addObject(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    const pageId = addObject(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`);
    pageIds.push(pageId);
  });

  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((body, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach(offset => {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], { type: "application/pdf" });
}

function wrapPdfLine(line, maxChars) {
  const clean = sanitizePdfText(String(line || ""));
  if (clean.length <= maxChars) return [clean];
  const words = clean.split(" ");
  const wrapped = [];
  let current = "";
  words.forEach(word => {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars) {
      if (current) wrapped.push(current);
      current = word;
    } else {
      current = next;
    }
  });
  if (current) wrapped.push(current);
  return wrapped;
}

function sanitizePdfText(text) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7E]/g, " ");
}

function pdfEscape(text) {
  return sanitizePdfText(text).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function downloadPdf(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function downloadJson() {
  download("respaldo-avicola.json", JSON.stringify(state, null, 2));
}

function download(filename, text) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

document.querySelector("#exportBtn").addEventListener("click", exportPdf);
document.querySelector("#menuToggle").addEventListener("click", () => document.querySelector(".sidebar").classList.toggle("open"));
window.addEventListener("resize", () => requestAnimationFrame(drawDashboardCharts));

render();
