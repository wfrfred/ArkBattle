import { chasing } from "arkbattle/content/enemies/act1autochess/hunter-spring/chase.js";
import { ref } from "arkbattle/core/unit/index.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    chasing(battle, ref(unit)) ? "MoveToHunter" : "Default";
