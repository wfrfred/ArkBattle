import { render } from "preact";
import "./sandbox/styles.css";
import { ArtworkContext, loadArtwork } from "./sandbox/Artwork.js";
import { createSandboxScenario } from "./sandbox/scenario.js";
import { App } from "./sandbox/App.js";

const root = document.getElementById("app");
if (root === null) {
    throw new Error("missing #app mount element");
}

root.textContent = "正在准备战场…";
void Promise.all([createSandboxScenario(), loadArtwork()])
    .then(([scenario, artwork]) => {
        render(
            <ArtworkContext.Provider value={artwork}>
                <App initial={scenario} />
            </ArtworkContext.Provider>,
            root,
        );
    })
    .catch((error: unknown) => {
        root.textContent = error instanceof Error ? error.message : String(error);
    });
