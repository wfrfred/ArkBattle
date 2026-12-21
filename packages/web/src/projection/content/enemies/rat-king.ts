import { hasShield } from "arkbattle/content/enemies/act5d0/rat-king/talent.js";
import type { RatKing } from "arkbattle/content/enemies/act5d0/rat-king/unit.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) =>
    hasShield(unit as RatKing) ? "Default" : "NoShield";
