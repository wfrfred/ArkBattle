import { ref } from "arkbattle/core/unit/index.js";
import { reborn } from "arkbattle/content/enemies/act16d5/free/talent.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    reborn(battle, ref(unit)) ? "Reborn" : "Default";

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId, variant }) =>
    variant === "SECOND_PHASE" || actionId === "ShieldBurstReborn" ? "Reborn" : "Default";
