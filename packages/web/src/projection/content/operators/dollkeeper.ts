import { ref } from "arkbattle/core/unit/index.js";
import { phase, type Phase } from "arkbattle/content/operators/specialist/dollkeeper/trait.js";
import type { PresentationModule } from "../../presentations.js";

export function standMode(form: Phase) {
    return form === "DOLL" ? "Stand" : null;
}

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    standMode(phase(battle, ref(unit)));

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === "dollkeeper/doll-attack" ? "Stand" : null;
