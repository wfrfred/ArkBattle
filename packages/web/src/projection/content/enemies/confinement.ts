import { confinementPhase } from "arkbattle/content/enemies/mechanics/confinement.js";
import type { PresentationModule } from "../../presentations.js";

function binding(phase: string) {
    switch (phase) {
        case "LIBERATED":
            return "L";
        case "WARNING":
            return "R";
        default:
            return "Default";
    }
}

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    binding(confinementPhase(battle, unit));

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ variant }) =>
    variant === null ? undefined : binding(variant);
