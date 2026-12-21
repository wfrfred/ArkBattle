import { advanced } from "arkbattle/content/enemies/act37side/alistair/advance.js";
import { ref } from "arkbattle/core/unit/index.js";
import type { PresentationModule } from "../../presentations.js";

export { giantBossHud } from "./giant-boss.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    advanced(battle, ref(unit)) ? "S1" : "Default";
