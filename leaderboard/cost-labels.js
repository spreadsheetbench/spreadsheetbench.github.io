const padding = 4;
const markerDiameter = 21;
const markerGap = 1.5;
const svgNamespace = 'http://www.w3.org/2000/svg';
const frameBatches = new WeakMap();

function clamp(value, low, high) {
  return Math.max(low, Math.min(value, high));
}

function nearestEdge(point, box) {
  return { x: clamp(point.x, box.left, box.right), y: clamp(point.y, box.top, box.bottom) };
}

// Test the segment against the horizontal and vertical ranges of a rectangle.
function crossesBox(start, end, box) {
  if (Math.max(start.x, end.x) < box.left || Math.min(start.x, end.x) > box.right ||
      Math.max(start.y, end.y) < box.top || Math.min(start.y, end.y) > box.bottom) return false;
  const dx = end.x - start.x, dy = end.y - start.y;
  let enter = 0, exit = 1;
  if (dx) {
    const a = (box.left - start.x) / dx, b = (box.right - start.x) / dx;
    enter = Math.max(enter, Math.min(a, b));
    exit = Math.min(exit, Math.max(a, b));
  }
  if (dy) {
    const a = (box.top - start.y) / dy, b = (box.bottom - start.y) / dy;
    enter = Math.max(enter, Math.min(a, b));
    exit = Math.min(exit, Math.max(a, b));
  }
  return enter < exit;
}

function placeLabel(point, obstacles, width, height) {
  const { labelWidth: w, labelHeight: h } = point;
  const lastLeft = Math.max(padding, width - padding - w);
  const lastTop = Math.max(padding, height - padding - h);
  const idealLeft = clamp(point.x - w / 2, padding, lastLeft);
  const idealTop = clamp(point.y - h / 2, padding, lastTop);

  // A free horizontal interval changes only when a label passes an obstacle edge.
  const lanes = new Set([idealTop, padding, lastTop]);
  for (const box of obstacles) {
    lanes.add(clamp(box.top - padding - h, padding, lastTop));
    lanes.add(clamp(box.bottom + padding, padding, lastTop));
  }

  let best, bestCost = Infinity;
  function consider(left, top) {
    const box = { left, top, right: left + w, bottom: top + h, owner: point };
    const end = nearestEdge(point, box);
    const distance = Math.hypot(point.x - end.x, point.y - end.y);
    // Prefer short guides and labels centered on their mark when distances tie.
    let cost = distance + 0.15 * Math.hypot(left + w / 2 - point.x, top + h / 2 - point.y);
    if (cost >= bestCost) return;
    for (const obstacle of obstacles) {
      if (obstacle.owner !== point && crossesBox(point, end, obstacle)) cost += 30;
      if (obstacle.guide && crossesBox(obstacle.owner, obstacle.guide, box)) cost += 30;
      if (cost >= bestCost) return;
    }
    if (cost < bestCost) {
      bestCost = cost;
      if (distance > point.radius + 5) box.guide = end;
      best = box;
    }
  }

  const byLeft = obstacles.slice().sort((a, b) => a.left - b.left);
  for (const top of lanes) {
    // Even the closest x in this lane cannot beat the current placement.
    const verticalDistance = Math.max(0, top - point.y, point.y - top - h);
    if (verticalDistance + 0.15 * Math.abs(top + h / 2 - point.y) >= bestCost) continue;
    let from = padding;
    for (const o of byLeft) {
      if (top >= o.bottom + padding - 0.01 || top + h <= o.top - padding + 0.01) continue;
      const to = Math.min(lastLeft, o.left - w - padding);
      if (from <= to) consider(clamp(idealLeft, from, to), top);
      from = Math.max(from, o.right + padding);
      if (from > lastLeft) break;
    }
    if (from <= lastLeft) consider(clamp(idealLeft, from, lastLeft), top);
  }

  // An oversized label may have no free slot in an unusually small embed.
  if (!best) consider(idealLeft, idealTop);
  return best;
}

function measure(plane, items) {
  const width = plane.clientWidth, height = plane.clientHeight;
  if (!width || !height || !plane.isConnected) return;
  const bounds = plane.getBoundingClientRect();
  const scaleX = bounds.width / plane.offsetWidth;
  const scaleY = bounds.height / plane.offsetHeight;
  const borderLeft = plane.clientLeft, borderTop = plane.clientTop;
  const points = items.map(({ button, label }) => {
    const mark = button.getBoundingClientRect(), text = label.getBoundingClientRect();
    const left = (mark.left - bounds.left) / scaleX - borderLeft;
    const top = (mark.top - bounds.top) / scaleY - borderTop;
    return {
      button, label, left: left + button.clientLeft, top: top + button.clientTop,
      x: left + mark.width / scaleX / 2, y: top + mark.height / scaleY / 2,
      labelWidth: text.width / scaleX, labelHeight: text.height / scaleY
    };
  }).filter(p => p.labelWidth && p.labelHeight);
  return { width, height, points };
}

function sameGeometry(previous, next) {
  if (!previous || previous.width !== next.width || previous.height !== next.height ||
      previous.points.length !== next.points.length) return false;
  return next.points.every((p, i) => {
    const q = previous.points[i];
    return p.button === q.button && p.x === q.x && p.y === q.y && p.left === q.left &&
      p.top === q.top && p.labelWidth === q.labelWidth && p.labelHeight === q.labelHeight;
  });
}

function layout(plane, { width, height, points }, layer) {
  const marks = points.map(point => {
    let diameter = markerDiameter;
    for (const other of points) {
      if (other === point) continue;
      const separation = Math.hypot(point.x - other.x, point.y - other.y);
      diameter = Math.min(diameter, Math.max(0, separation - markerGap));
    }
    point.radius = diameter / 2;
    return {
      left: point.x - point.radius, right: point.x + point.radius,
      top: point.y - point.radius, bottom: point.y + point.radius, owner: point
    };
  });

  // Give clusters first choice of space. Then shorten guides using the free
  // space left by the complete layout, keeping every other label in place.
  for (const p of points) {
    p.neighbors = points.filter(q => q !== p &&
      Math.abs(p.x - q.x) < (p.labelWidth + q.labelWidth) / 2 &&
      Math.abs(p.y - q.y) < 2 * p.labelHeight).length;
  }
  const order = points.slice().sort((a, b) => b.neighbors - a.neighbors || b.labelWidth - a.labelWidth);
  const placed = new Map();
  for (const pass of [order, order.slice().reverse()]) {
    for (const point of pass) {
      placed.delete(point);
      placed.set(point, placeLabel(point, marks.concat([...placed.values()]), width, height));
    }
  }

  const lines = plane.ownerDocument.createDocumentFragment();
  for (const [point, box] of placed) {
    point.button.style.setProperty('--point-diameter', 2 * point.radius + 'px');
    point.label.style.left = (box.left - point.left) + 'px';
    point.label.style.top = (box.top - point.top) + 'px';
    if (!box.guide) continue;
    const { x, y } = box.guide;
    const length = Math.hypot(x - point.x, y - point.y);
    const inset = point.radius / length;
    const line = plane.ownerDocument.createElementNS(svgNamespace, 'line');
    line.setAttribute('x1', point.x + (x - point.x) * inset);
    line.setAttribute('y1', point.y + (y - point.y) * inset);
    line.setAttribute('x2', x);
    line.setAttribute('y2', y);
    lines.append(line);
  }
  layer.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
  layer.replaceChildren(lines);
}

// A size or font change can wake several charts at once. Read every dirty
// plane before writing to any of them, so their DOM reads share one reflow.
function frameBatch(win) {
  let batch = frameBatches.get(win);
  if (batch) return batch;
  const pending = new Set();
  let frame = 0;
  batch = {
    add(chart) {
      pending.add(chart);
      if (frame) return;
      frame = win.requestAnimationFrame(() => {
        frame = 0;
        const updates = Array.from(pending).filter(item => item.measure());
        pending.clear();
        for (const item of updates) item.render();
      });
    },
    remove(chart) {
      pending.delete(chart);
      if (!pending.size) {
        win.cancelAnimationFrame(frame);
        frame = 0;
      }
    }
  };
  frameBatches.set(win, batch);
  return batch;
}

export function installCostLabels(plane, points, leaderLayer) {
  const items = Array.from(points, button => ({ button, label: button.querySelector('.cmp-point-label') }))
    .filter(item => item.label);
  const win = plane.ownerDocument.defaultView;
  const batch = frameBatch(win);
  let previous, active = true, nearby = false;
  const chart = {
    measure() {
      const next = measure(plane, items);
      if (!next || sameGeometry(previous, next)) return false;
      previous = next;
      return true;
    },
    render() {
      layout(plane, previous, leaderLayer);
    }
  };
  function schedule() {
    if (active && nearby) batch.add(chart);
  }
  const observer = new win.ResizeObserver(schedule);
  function watchSizes(visible) {
    if (!active || visible === nearby) return;
    nearby = visible;
    if (visible) {
      // ResizeObserver supplies the initial sizes, including after a hidden mount.
      observer.observe(plane);
      for (const { label } of items) observer.observe(label);
    } else {
      observer.disconnect();
      batch.remove(chart);
    }
  }
  const viewport = win.IntersectionObserver && new win.IntersectionObserver(entries => {
    watchSizes(entries[entries.length - 1].isIntersecting);
  }, { rootMargin: '500px 0px' });
  if (viewport) viewport.observe(plane);
  else watchSizes(true);
  plane.ownerDocument.fonts?.ready.then(schedule);
  // Printing includes the whole document, even charts that were never scrolled into view.
  function printLayout() {
    batch.remove(chart);
    if (chart.measure()) chart.render();
  }
  win.addEventListener('beforeprint', printLayout);
  win.addEventListener('afterprint', schedule);
  return () => {
    active = false;
    viewport?.disconnect();
    observer.disconnect();
    batch.remove(chart);
    win.removeEventListener('beforeprint', printLayout);
    win.removeEventListener('afterprint', schedule);
  };
}
