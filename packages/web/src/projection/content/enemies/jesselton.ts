import { isKiller } from "arkbattle/content/enemies/act15d0/jesselton/forms.js";
import type { Jesselton } from "arkbattle/content/enemies/act15d0/jesselton/unit.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) =>
    isKiller(unit as Jesselton) ? "R" : "Default";

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ variant }) => {
    if (variant === "MELEE") {
        return "R";
    }
    if (variant === "RANGED") {
        return "Default";
    }

    return undefined;
};
