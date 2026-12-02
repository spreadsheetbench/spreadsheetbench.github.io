import { getModelIcon } from "../model-icons/model-icons.js";

const chart = document.querySelector("#top-results");

function makeBar(entry, topScore) {
  const item = document.createElement("li");
  item.dataset.organization = entry.organization;
  item.style.setProperty("--bar-height", (topScore ? entry.score / topScore * 100 : 0) + "%");
  item.title = [entry.model, entry.effort, entry.score + "%"].filter(Boolean).join(" · ");

  const plot = document.createElement("div");
  plot.className = "home-bar-plot";
  const bar = document.createElement("span");
  bar.className = "home-bar";
  const value = document.createElement("strong");
  value.className = "home-bar-value";
  value.textContent = entry.score.toFixed(1) + "%";
  bar.append(value);
  plot.append(bar);

  const symbol = document.createElement("span");
  symbol.className = "home-bar-icon";
  symbol.setAttribute("aria-hidden", "true");
  symbol.textContent = entry.organization?.charAt(0) || entry.model.charAt(0);
  const source = getModelIcon(entry);
  if (source) {
    const icon = new Image(18, 18);
    icon.alt = "";
    icon.addEventListener("load", () => symbol.replaceChildren(icon), { once: true });
    icon.src = source;
  }
  const name = document.createElement("span");
  name.className = "home-bar-name";
  name.textContent = entry.model;
  item.append(plot, symbol, name);
  return item;
}

async function showLeaders() {
  const response = await fetch("/data/leaderboard-v2-verified.json", { cache: "no-cache" });
  if (!response.ok) throw new Error("Rankings unavailable");
  const entries = await response.json();
  const leaders = entries.filter(entry => Number.isFinite(entry.score) && entry.scaffold === "mini-swe-agent")
    .sort((a, b) => b.score - a.score || (a.date || "9999").localeCompare(b.date || "9999") ||
      a.model.localeCompare(b.model)).slice(0, 10);
  const bars = leaders.map(entry => makeBar(entry, leaders[0].score));

  function fitBars() {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const count = Math.min(bars.length, Math.max(1, Math.floor(chart.clientWidth / (4.75 * rem))));
    if (chart.childElementCount !== count) chart.replaceChildren(...bars.slice(0, count));
  }
  fitBars();
  new ResizeObserver(fitBars).observe(chart);
}

showLeaders().catch(() => { /* The full leaderboard link remains available. */ });
