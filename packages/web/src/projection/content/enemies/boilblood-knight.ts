import { isRaging } from "arkbattle/content/enemies/act13d5/boilblood-knight/rage.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    isRaging(battle, unit) ? "Rage" : "Default";
