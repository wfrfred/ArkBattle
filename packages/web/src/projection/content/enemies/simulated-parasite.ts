import { isContentEvent } from "arkbattle/core/battle/index.js";
import {
    isParasitic,
    parasiteAttached,
    parasiteReborn,
} from "arkbattle/content/enemies/act1autochess/simulated-parasite/parasitism.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    isParasitic(battle, unit) ? "Parasitic" : "Default";

export const transition: NonNullable<PresentationModule["transition"]> = (event) => {
    if (isContentEvent(event, parasiteAttached)) {
        return { host: event.payload.source, mode: "Parasitic" };
    }
    if (isContentEvent(event, parasiteReborn)) {
        return { host: event.payload.host, mode: "Default" };
    }

    return undefined;
};
