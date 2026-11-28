import { createRoot, hydrateRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";
const root = document.getElementById("root");
const path = window.location.pathname.replace(/\/+$/, "") || "/";
// The SPA fallback contains home HTML, and query filters can change the first render.
if (
  root.hasChildNodes() &&
  root.dataset.prerenderPath === path &&
  !window.location.search
)
  hydrateRoot(root, <App />);
else createRoot(root).render(<App />);
