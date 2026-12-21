import { isEnhanced } from "arkbattle/content/enemies/act3autochess/binding-cocoon/unit.js";
import { ref } from "arkbattle/core/unit/index.js";
import type { PresentationModule } from "../../presentations.js";

export const bodyEffect: NonNullable<PresentationModule["bodyEffect"]> = (battle, unit) =>
    isEnhanced(battle, ref(unit)) ? "enemy_acweb_02" : "enemy_acweb_01";
