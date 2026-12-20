import { render } from "preact";
import "./styles.css";
import { ArtworkContext, installHudArtwork, loadArtwork } from "./Artwork.js";
import { createSandboxScenario } from "./scenario.js";
import { contentPresentation, loadBodyEffects } from "./content-presentation.js";
import { App } from "./App.js";

const root = document.getElementById("app");
if (root === null) {
    throw new Error("missing #app mount element");
}

root.textContent = "正在准备战场…";
void Promise.all([createSandboxScenario(), loadArtwork(), loadBodyEffects()])
    .then(([scenario, artwork, bodyEffects]) => {
        installHudArtwork(root, artwork);
        render(
            <ArtworkContext.Provider value={artwork}>
                <App initial={scenario} content={{ ...contentPresentation, bodyEffects }} />
            </ArtworkContext.Provider>,
            root,
        );
    })
    .catch((error: unknown) => {
        root.textContent = error instanceof Error ? error.message : String(error);
    });
