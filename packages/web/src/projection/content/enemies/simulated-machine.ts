import { hasArmor } from "arkbattle/content/enemies/act3autochess/impact-machine/armor.js";
import { ref } from "arkbattle/core/unit/index.js";
import type { PresentationModule } from "../../presentations.js";

export { giantBossHud } from "./giant-boss.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    hasArmor(battle, ref(unit)) ? "WithArmor" : "Default";
