import { isPassionate } from "arkbattle/content/enemies/act1autochess/reverberation/ensemble.js";
import type { Reverberation } from "arkbattle/content/enemies/act1autochess/reverberation/unit.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) =>
    isPassionate(unit as Reverberation) ? "Passion" : "Depression";

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ variant }) => {
    if (variant === "PassionSkill") {
        return "Passion";
    }
    if (variant === "DepassionSkill") {
        return "Depression";
    }

    return undefined;
};
