import { isProp } from "arkbattle/content/enemies/mechanics/rebirth.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    isProp(battle, unit) ? "Prop" : "Default";
