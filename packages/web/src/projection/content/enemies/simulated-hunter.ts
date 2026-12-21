import { charging } from "arkbattle/content/enemies/act1autochess/simulated-hunter/charge.js";
import { ref } from "arkbattle/core/unit/index.js";
import type { PresentationModule } from "../../presentations.js";

export const linkedProjectiles = ["projectile_enemy_achunt_ray"];

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    charging(battle, ref(unit)) ? "S1" : "Default";
