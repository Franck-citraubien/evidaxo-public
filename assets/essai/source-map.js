// The links still point to the official sources without JavaScript.
const map = document.querySelector('.source-map');
const dialog = map.querySelector('dialog');
const toggle = map.querySelector('.source-controls button');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let paused = reduced.matches;
let visible = false;

function updateMotion() {
  map.classList.toggle('playing', !paused);
  map.classList.toggle('flowing', visible && !paused && !dialog.open);
  toggle.textContent = paused ? 'Animer les flux' : 'Suspendre l’animation';
}

toggle.hidden = false;
toggle.onclick = () => {
  paused = !paused;
  updateMotion();
};
reduced.addEventListener('change', () => {
  paused = reduced.matches;
  updateMotion();
});
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  updateMotion();
}).observe(map);
updateMotion();

for (const tile of map.querySelectorAll('.source-tile')) {
  tile.setAttribute('aria-haspopup', 'dialog');
  tile.onclick = event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    dialog.querySelector('h4').textContent = tile.getAttribute('aria-label');
    dialog.querySelector('p').textContent = tile.dataset.description;
    dialog.querySelector('a').href = tile.href;
    dialog.showModal();
    updateMotion();
  };
}
dialog.querySelector('button').onclick = () => dialog.close();
dialog.addEventListener('close', updateMotion);
dialog.onclick = event => {
  if (event.target !== dialog) return;
  const {left, top, right, bottom} = dialog.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close();
};

// Anchor the curves to the actual positions after font loading, wrapping or zoom.
const layout = map.querySelector('.source-layout');
const wires = map.querySelector('.source-wires');
const logo = map.querySelector('.source-brand img');
const branches = [...map.querySelectorAll('.source-families li')].map(row => {
  const track = document.createElementNS(wires.namespaceURI, 'path');
  const pulse = track.cloneNode();
  pulse.setAttribute('class', 'source-pulse');
  pulse.setAttribute('pathLength', '100');
  wires.prepend(track);
  wires.append(pulse);
  return {row, track, pulse};
});

function connect() {
  const box = layout.getBoundingClientRect();
  const hub = logo.getBoundingClientRect();
  const mobile = getComputedStyle(layout).getPropertyValue('--vertical').trim() === '1';
  const endX = hub.left - box.left + hub.width * (mobile ? .17 : .84);
  const endY = hub.top - box.top + hub.height * (mobile ? .36 : .53);
  branches.forEach(({row, track, pulse}, i) => {
    const title = row.querySelector('strong').getBoundingClientRect();
    const x = title.left - box.left - 7;
    const y = title.top - box.top + title.height / 2;
    const dx = (x - endX) * .54;
    const d = mobile
      ? `M${x} ${y} Q16 ${y} 16 ${y-18} V${endY+22} Q16 ${endY} 38 ${endY} H${endX}`
      : `M${x} ${y} C${x-dx} ${y} ${endX+dx} ${endY} ${endX} ${endY}`;
    track.setAttribute('d', d);
    pulse.setAttribute('d', d);
    pulse.style.color = getComputedStyle(row).getPropertyValue('--flow');
    pulse.style.animationDelay = -((i * 1.65 + .7) % 4) + 's';
  });
}
const observer = new ResizeObserver(connect);
observer.observe(layout);
observer.observe(logo);
for (const {row} of branches) observer.observe(row);
