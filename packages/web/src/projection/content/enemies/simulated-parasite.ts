import {
    isParasitic,
    parasiteAttached,
    parasiteReborn,
} from "arkbattle/content/enemies/act1autochess/simulated-parasite/parasitism.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    isParasitic(battle, unit) ? "Parasitic" : "Default";

export const register: NonNullable<PresentationModule["register"]> = (on) => {
    on(parasiteAttached, ({ source }, output) => {
        output.transition(source, "Parasitic");
    });
    on(parasiteReborn, ({ host }, output) => {
        output.transition(host, "Default");
    });
};
