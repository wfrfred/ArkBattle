import { ref } from "arkbattle/core/unit/index.js";
import { isReborn } from "arkbattle/content/enemies/act14side/degenbrecher/clear-sp.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    isReborn(battle, ref(unit)) ? "Reborn" : "Default";

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId, variant }) =>
    variant === "DOUBLE_STRIKE" || actionId === "CircleAttack2" || actionId === "Blink2"
        ? "Reborn"
        : "Default";
