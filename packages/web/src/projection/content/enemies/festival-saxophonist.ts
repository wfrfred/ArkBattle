import { ref } from "arkbattle/core/unit/index.js";
import { revealed } from "arkbattle/content/enemies/mechanics/revealed-mode.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    revealed(battle, ref(unit)) ? "Attack" : "Default";

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === "fire" || actionId === "normal-attack" ? "Attack" : undefined;
