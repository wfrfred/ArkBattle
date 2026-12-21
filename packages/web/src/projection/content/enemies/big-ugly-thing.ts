import { isBird } from "arkbattle/content/enemies/act12d0/big-ugly-thing/rebirth.js";
import type { BigUglyThing } from "arkbattle/content/enemies/act12d0/big-ugly-thing/unit.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) =>
    isBird(unit as BigUglyThing) ? "Bird" : "Default";
