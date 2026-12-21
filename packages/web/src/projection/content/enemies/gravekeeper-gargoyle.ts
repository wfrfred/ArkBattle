import { isFlying, isStone } from "arkbattle/content/enemies/main-09/gravekeeper-gargoyle/stone.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) => {
    if (isFlying(battle, unit)) {
        return "Fly";
    }

    return isStone(battle, unit) ? "Stone" : "Walk";
};

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === "flying-attack" ? "Fly" : "Walk";
