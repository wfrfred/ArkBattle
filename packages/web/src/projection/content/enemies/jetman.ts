import { isFlying } from "arkbattle/content/enemies/act12d6/jetman/take-off.js";
import type { Jetman } from "arkbattle/content/enemies/act12d6/jetman/unit.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) =>
    isFlying(unit as Jetman) ? "Fly" : "Default";
