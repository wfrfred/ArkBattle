import { hasMembrane } from "arkbattle/content/enemies/act1autochess/simulated-mirror-membrane/membrane.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    hasMembrane(battle, unit) ? "Default" : "NoRef";
