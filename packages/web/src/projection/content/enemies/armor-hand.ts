import {
    handPhase,
    type ArmorHand,
} from "arkbattle/content/enemies/act1autochess/armor-hand/unit.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) => {
    switch (handPhase(unit as ArmorHand)) {
        case "DOCKED":
            return "Default";
        case "LAUNCHED":
            return "Skill";
        case "RETURNED":
            return "Back_End";
    }
};
