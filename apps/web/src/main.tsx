import "@brainy/ui/styles.css";
import { now } from "@brainy/language";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";

document.documentElement.lang = now.id;
document.documentElement.dir = now.dir;

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
