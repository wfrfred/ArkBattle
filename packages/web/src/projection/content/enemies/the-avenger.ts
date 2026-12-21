import type { TheAvenger } from "arkbattle/content/enemies/crisis-12/the-avenger/unit.js";
import { isReborn, isRushing } from "arkbattle/content/enemies/crisis-12/the-avenger/rush.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) => {
    const reborn = isReborn(unit as TheAvenger);
    if (isRushing(battle, unit)) {
        return reborn ? "Reborn_Rush" : "Default_Rush";
    }

    return reborn ? "Reborn" : "Default";
};

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({
    actionId,
    variant,
}) => {
    if (actionId !== "Rush") {
        return undefined;
    }

    return variant === "STUN_IMMUNE" ? "Reborn" : "Default";
};
