(() => {
  const navLinks = [...document.querySelectorAll(".research-tabs a")];
  const exampleLinks = [...document.querySelectorAll(".research-example-nav a")];
  const panels = [...document.querySelectorAll(".research-panel")];
  const examples = [...document.querySelectorAll(".research-example")];
  const sectionsAndExamples = [...panels, ...examples];

  const positions = new Map();
  let visit = history.state?.researchVisit;

  function markCurrent(links, id) {
    for (const link of links) {
      const current = link.hash === "#" + id;
      if (current && !link.hasAttribute("aria-current")) link.setAttribute("aria-current", "location");
      else if (!current) link.removeAttribute("aria-current");
    }
  }

  function selection(hash) {
    const target = document.getElementById(hash.slice(1));
    return {
      section: target?.closest(".research-panel") || panels[0],
      example: target?.closest(".research-example") || examples[0]
    };
  }

  function showSection(hash) {
    const { section, example } = selection(hash);
    for (const item of sectionsAndExamples) {
      const hidden = item !== section && item !== example;
      if (item.hidden !== hidden) item.hidden = hidden;
    }
    markCurrent(navLinks, section.id);
    markCurrent(exampleLinks, example.id);
  }

  // A tab click keeps the controls in view. Track each visit separately so
  // Back/Forward restores its reading position without jumping to the anchor.
  function rememberPosition() {
    if (visit) positions.set(visit, { x: window.scrollX, y: window.scrollY });
  }

  function newVisit() {
    return globalThis.crypto?.randomUUID?.() || String(Math.random());
  }

  for (const link of [...navLinks, ...exampleLinks]) {
    const loadFirstImage = () => {
      const { section, example } = selection(link.hash);
      const image = (section.contains(example) ? example : section).querySelector(".research-image img");
      if (image?.loading === "lazy") image.loading = "eager";
    };
    link.addEventListener("pointerenter", loadFirstImage, { once: true });
    link.addEventListener("focus", loadFirstImage, { once: true });
    link.addEventListener("click", event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (location.hash !== link.hash) {
        if (!visit) {
          visit = newVisit();
          history.replaceState({ ...history.state, researchVisit: visit }, "");
        }
        rememberPosition();
        history.scrollRestoration = "manual";
        visit = newVisit();
        history.pushState({ researchVisit: visit }, "", link.hash);
      }
      showSection(link.hash);
    });
  }

  window.addEventListener("popstate", event => {
    rememberPosition();
    visit = event.state?.researchVisit;
    showSection(location.hash);
    const position = positions.get(visit);
    if (position) window.scrollTo({ left: position.x, top: position.y, behavior: "instant" });
  });
  window.addEventListener("hashchange", () => showSection(location.hash));
  // Cross-page navigation and reloads retain the browser's normal restoration.
  window.addEventListener("pagehide", () => {
    rememberPosition();
    if (visit) history.scrollRestoration = "auto";
  });
  showSection(location.hash);

  async function showTopScore(link) {
    const response = await fetch(link.dataset.scoreSource);
    if (!response.ok) return;
    const rows = await response.json();
    const scores = rows.map(row => row.score).filter(Number.isFinite);
    if (scores.length) link.textContent = Math.max(...scores).toFixed(2) + "%";
  }

  const scoreLink = document.querySelector("[data-score-source]");
  // On a failed request the link still opens the full rankings.
  showTopScore(scoreLink).catch(() => {});
})();
