import { mount } from "svelte";
import "@fontsource-variable/inter/opsz.css";
import "./app.css";
import App from "./App.svelte";

mount(App, { target: document.getElementById("app")! });
if (import.meta.env.PROD && "serviceWorker" in navigator && location.protocol.startsWith("http") && window.top === window) {
  const slow = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  navigator.serviceWorker.register("./sw.js").then(() => navigator.serviceWorker.ready).then((r) => { if (!slow) setTimeout(() => r.active?.postMessage("rest"), 12_000); }, () => { /* the planner works without it, only not offline */ });
}
