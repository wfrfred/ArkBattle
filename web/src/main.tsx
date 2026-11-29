import { render } from "preact";
import "./sandbox/styles.css";
import { App } from "./sandbox/App.js";

const root = document.getElementById("app");
if (root === null) {
    throw new Error("missing #app mount element");
}

render(<App />, root);
