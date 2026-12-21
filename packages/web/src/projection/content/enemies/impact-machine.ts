import { phase } from "arkbattle/content/enemies/act3autochess/impact-machine/action.js";
import type { PresentationModule } from "../../presentations.js";

export const linkedProjectiles = ["projectile_enemy_acfnca"];

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) => {
    switch (phase(unit)) {
        case "MOVING":
        case "FALLING":
            return "MoveMode";
        case "STOPPED":
            return "AfterFalldown";
        case "STARTING":
        case "DOCKED":
        case "LAUNCHING":
            return "Default";
    }
};
