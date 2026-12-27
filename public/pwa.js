"use strict";
// Instalación y uso sin conexión.
if ("serviceWorker" in navigator) navigator.serviceWorker.register(window.trustedTypes ? trustedTypes.createPolicy("aucorsiva", { createScriptURL: () => "sw.js" }).createScriptURL("") : "sw.js").catch(() => {});
{
  const installed = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches, KEY = "aucorsiva.hint"; let seen = false;
  try { seen = localStorage.getItem(KEY) === "1"; } catch { /* sin almacenamiento */ }
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) && !installed && !seen) {
    const box = document.createElement("div"), p = document.createElement("p"), b = document.createElement("button");
    box.id = "hint"; p.textContent = "Instálala: abre esta página en Safari, pulsa Compartir y elige «Añadir a pantalla de inicio»."; b.textContent = "Entendido"; b.className = "b p";
    b.onclick = () => { box.remove(); try { localStorage.setItem(KEY, "1"); } catch { /* sin almacenamiento */ } };
    box.append(p, b); document.body.append(box);
  }
}
// Versión nueva: se aplica sola al abrir la app o al volver a ella, nunca mientras la estás usando.
if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
  const born = performance.now(); let ready = false;
  const busy = () => document.querySelector("dialog[open]") !== null;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (performance.now() - born < 6000 && !busy()) location.reload(); else ready = true; });
  document.addEventListener("visibilitychange", () => { if (document.hidden) return; if (ready && !busy()) return location.reload(); navigator.serviceWorker.getRegistration().then(r => r?.update()).catch(() => {}); });
}
