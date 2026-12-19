import { createRoot } from "react-dom/client";
import App from "./App";
import { PHOTO } from "./theme";
import "./styles.css";

document.documentElement.style.setProperty("--photo", `url("${PHOTO.url}")`);

createRoot(document.getElementById("root")!).render(<App />);
