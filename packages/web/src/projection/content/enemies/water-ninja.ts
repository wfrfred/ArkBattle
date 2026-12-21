import {
    isRotating,
    rotationStarted,
    rotationEnded,
} from "arkbattle/content/enemies/act44side/water-ninja/rotation.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    isRotating(battle, unit) ? "M1" : "Default";

export const register: NonNullable<PresentationModule["register"]> = (on) => {
    on(rotationStarted, ({ host }, output) => {
        output.transition(host, "M1");
    });
    on(rotationEnded, ({ host }, output) => {
        output.transition(host, "Default");
    });
};
