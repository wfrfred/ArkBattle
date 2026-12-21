import { isTriple } from "arkbattle/content/enemies/initial/w/c4.js";
import type { EnemyW } from "arkbattle/content/enemies/initial/w/unit.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) =>
    isTriple(unit as EnemyW) ? "T1" : "Default";

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({
    actionId,
    variant,
}) => {
    if (actionId !== "C4") {
        return undefined;
    }

    return variant === "TRIPLE_MARK" ? "T1" : "Default";
};
