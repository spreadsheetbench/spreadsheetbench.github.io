import { getModelIcon } from "../model-icons/model-icons.js";
import { readLeaderboardData, loadEditionData } from "../../leaderboard/edition-data.js?v=bbebc8b7";
import { rankVerifiedModels } from "../../leaderboard/verified-display.js?v=fc6ff3f1";

let activeItem = null;
let pinned = false;

function detailList(className, fields) {
  const list = document.createElement("dl");
  list.className = className;
  for (const [label, text] of fields) {
    const row = document.createElement("div");
    const term = document.createElement("dt");
    const value = document.createElement("dd");
    term.textContent = label;
    value.textContent = text ?? "—";
    row.append(term, value);
    list.append(row);
  }
  return list;
}

function makeDetail({ model, best, rank }, categories, chartId) {
  const { entry, score } = best;
  const detail = document.createElement("div");
  detail.className = "home-bar-detail";
  detail.id = chartId + "-details-" + rank;
  detail.hidden = true;
  detail.setAttribute("role", "tooltip");
  const heading = document.createElement("div");
  heading.className = "home-detail-heading";
  const name = document.createElement("strong");
  name.textContent = model;
  const overall = document.createElement("span");
  overall.textContent = score.toFixed(2) + "%";
  heading.append(name, overall);
  const scores = Object.entries(categories).map(([key, label]) => {
    const value = entry.subscores?.[key];
    return [label, Number.isFinite(value) ? value.toFixed(2) + "%" : "—"];
  });
  detail.append(heading, detailList("home-detail-config", [
    ["Harness", entry.scaffold], ["Reasoning effort", entry.addon ? null : entry.effort]
  ]), detailList("home-detail-scores", scores));
  return detail;
}

function positionDetail() {
  if (!activeItem) return;
  const detail = activeItem.querySelector(".home-bar-detail");
  const anchor = activeItem.getBoundingClientRect();
  const viewport = document.documentElement;
  if (anchor.bottom <= 0 || anchor.top >= viewport.clientHeight) {
    closeDetail();
    return;
  }
  const margin = 8;
  const width = detail.offsetWidth;
  const height = detail.offsetHeight;
  const maxX = viewport.clientWidth - width - margin;
  const maxY = viewport.clientHeight - height - margin;
  let x = anchor.left + (anchor.width - width) / 2;
  let y = anchor.top - height;
  if (y < margin) {
    // Keep the active column visible when there is no room above the chart.
    y = anchor.top;
    if (anchor.right <= maxX) x = anchor.right;
    else if (anchor.left - width >= margin) x = anchor.left - width;
    else y = anchor.bottom;
  }
  // The detail is fixed to the viewport, so the sideways-scrolling chart does not clip it.
  detail.style.left = Math.round(Math.max(margin, Math.min(x, maxX))) + "px";
  detail.style.top = Math.round(Math.max(margin, Math.min(y, maxY))) + "px";
}

function closeDetail() {
  if (!activeItem) return;
  activeItem.querySelector(".home-bar-detail").hidden = true;
  activeItem.classList.remove("is-active");
  activeItem = null;
  pinned = false;
}

function openDetail(item) {
  if (activeItem === item) return;
  closeDetail();
  activeItem = item;
  item.classList.add("is-active");
  item.querySelector(".home-bar-detail").hidden = false;
  positionDetail();
}

function makeBar(group, topScore, categories, chartId) {
  const { model, best, extra } = group;
  const { entry, score } = best;
  const organization = entry.organization || extra.find(run => run.entry.organization)?.entry.organization;
  const item = document.createElement("li");
  if (organization) item.dataset.organization = organization;
  if (entry.addon) item.classList.add("is-addin");
  item.style.setProperty("--bar-height", (topScore ? score / topScore * 100 : 0) + "%");
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "home-bar-trigger";
  trigger.setAttribute("aria-label", model + ", " + score.toFixed(1) + "% overall");
  const plot = document.createElement("span");
  plot.className = "home-bar-plot";
  const bar = document.createElement("span");
  bar.className = "home-bar";
  const value = document.createElement("strong");
  value.className = "home-bar-value";
  value.textContent = score.toFixed(1) + "%";
  bar.append(value);
  plot.append(bar);

  const symbol = document.createElement("span");
  symbol.className = "home-bar-icon";
  symbol.setAttribute("aria-hidden", "true");
  symbol.textContent = (organization || model).charAt(0);
  const source = getModelIcon({ model: entry.model });
  if (source) {
    const icon = new Image(18, 18);
    icon.alt = "";
    icon.addEventListener("load", () => symbol.replaceChildren(icon), { once: true });
    icon.src = source;
  }
  const name = document.createElement("span");
  name.className = "home-bar-name";
  name.textContent = model;
  trigger.append(plot, symbol, name);
  const detail = makeDetail(group, categories, chartId);
  trigger.setAttribute("aria-describedby", detail.id);
  item.append(trigger, detail);
  item.addEventListener("pointerenter", event => {
    if (event.pointerType !== "touch") openDetail(item);
  });
  item.addEventListener("pointerleave", () => {
    if (activeItem === item && !pinned && !trigger.matches(":focus-visible")) closeDetail();
  });
  trigger.addEventListener("focus", () => openDetail(item));
  trigger.addEventListener("blur", () => { if (activeItem === item) closeDetail(); });
  trigger.addEventListener("click", () => {
    if (activeItem === item && pinned) closeDetail();
    else {
      openDetail(item);
      pinned = true;
    }
  });
  return item;
}

async function showLeaders() {
  const catalog = await readLeaderboardData("leaderboards.json");
  const edition = catalog.find(item => item.id === "v2-verified");
  if (!edition) return;
  const { entries } = await loadEditionData(edition);
  const leaders = rankVerifiedModels(entries).slice(0, 10);
  const sheetsChart = document.querySelector("#top-results-sheets");
  if (!sheetsChart || !edition.sheetsFile) return showChart(document.querySelector("#top-results"), leaders, leaders[0].best.score, edition);
  // An add-on is its own bar, named after the model it runs.
  const sheets = (await readLeaderboardData(edition.sheetsFile).catch(() => [])).map(entry => {
    const organization = entry.organization || entries.find(other => other.model === entry.model)?.organization;
    return entry.addon ? { ...entry, organization, bar: entry.model + (entry.scaffold.endsWith(" add-on") ? " add-on" : " " + entry.scaffold) } : { ...entry, organization };
  });
  const sheetLeaders = rankVerifiedModels(sheets.map(entry => ({ ...entry, model: entry.bar || entry.model }))).slice(0, 10);
  for (const group of sheetLeaders) group.best.entry = { ...group.best.entry, model: sheets.find(entry => (entry.bar || entry.model) === group.model).model };
  const topScore = Math.max(leaders[0].best.score, sheetLeaders[0]?.best.score ?? 0);   // both charts share one scale
  showChart(document.querySelector("#top-results"), leaders, topScore, edition);
  showChart(sheetsChart, sheetLeaders, topScore, edition);
}

function showChart(chart, leaders, topScore, edition) {
  const bars = leaders.map(group => makeBar(group, topScore, edition.categories, chart.id));

  // All ten bars are always there; a chart too narrow for them is swiped sideways.
  chart.replaceChildren(...bars);
  chart.addEventListener("scroll", closeDetail, { passive: true });
}

document.addEventListener("pointerdown", event => {
  if (activeItem && !activeItem.contains(event.target)) closeDetail();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeDetail();
});
window.addEventListener("resize", positionDetail);
window.addEventListener("scroll", positionDetail, { passive: true });

showLeaders().catch(() => { /* The full leaderboard link remains available. */ });
