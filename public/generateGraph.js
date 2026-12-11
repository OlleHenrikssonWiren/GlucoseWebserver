

// 1440 minutes a day
// 1 dot every 5 minutes
// 1440 / 5 = 255
// there should be 255 dots across 100vw
// X is 5 next chunk
// Y: 0 < Y < 20
// Y can only in/decrease up to 2 between each chunk
const svg = document.getElementById("g");
const ns = "http://www.w3.org/2000/svg";

const H = 200; // height på canvas
const step = 2;                 // a dot every 2vw
const maxStep = 30; // hur många steg nästa knapp får ta som mest
const sameDirChance = 0.7;
const r = 5;
const floatRange = 3;           // must match the translateY in the keyframes

let prev = H / 2;
let dir = Math.random() < 0.5 ? 1 : -1;

for (let v = 0; v <= 100; v += step) {
  if (v > 0) {
    if (Math.random() > sameDirChance) dir *= -1;
    const size = Math.random() * maxStep;
    let y = prev + dir * size;
    if (y < r + floatRange || y > H - r - floatRange) {
      dir *= -1;
      y = prev + dir * size;
    }
    prev = Math.max(r + floatRange, Math.min(H - r - floatRange, y));
  }

  const el = document.createElementNS(ns, "circle");
  el.setAttribute("class", "dot");
  el.setAttribute("cx", v + "%");
  el.setAttribute("cy", prev);
  el.setAttribute("r", r);
  el.style.setProperty("--dur", (2.5 + Math.random() * 2) + "s");   // 2.5s to 4.5s
  el.style.setProperty("--delay", (-Math.random() * 4) + "s");      // negative = already mid-motion
  svg.appendChild(el);
  document.querySelector(".graphCover").classList.add("removed");
}


const dots = svg.querySelectorAll("circle");
const radius = 60;                              // how close the mouse must be (px)
const maxPush = 20;                             // how far a dot gets pushed (px)
svg.addEventListener("mousemove", (mouseEvent) => {
  const rect = svg.getBoundingClientRect();
  const x = mouseEvent.clientX - rect.left;
  const y = mouseEvent.clientY - rect.top;
  for (const dot of dots) {
    const dotX = (parseFloat(dot.getAttribute("cx")) / 100) * rect.width;
    const dotY = parseFloat(dot.getAttribute("cy"));

    const dx = dotX - x;
    const dy = dotY - y;
    const dist = Math.hypot(dx, dy);

    if (dist < radius && dist > 0) {
      const push = (1 - dist / radius) * maxPush;       // stronger when closer
      dot.style.translate = `${(dx / dist) * push}px ${(dy / dist) * push}px`;
    } else {
      dot.style.translate = "0px 0px";
    }
  }
  });
  svg.addEventListener("pointerleave", () => {
  for (const dot of dots) dot.style.translate = "0px 0px";
});