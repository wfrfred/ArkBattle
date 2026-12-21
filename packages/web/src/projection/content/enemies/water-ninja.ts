import { isContentEvent } from "arkbattle/core/battle/index.js";
import {
    isRotating,
    rotationStarted,
    rotationEnded,
} from "arkbattle/content/enemies/act44side/water-ninja/rotation.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    isRotating(battle, unit) ? "M1" : "Default";

export const transition: NonNullable<PresentationModule["transition"]> = (event) => {
    if (isContentEvent(event, rotationStarted)) {
        return { host: event.payload.host, mode: "M1" };
    }
    if (isContentEvent(event, rotationEnded)) {
        return { host: event.payload.host, mode: "Default" };
    }

    return undefined;
};
