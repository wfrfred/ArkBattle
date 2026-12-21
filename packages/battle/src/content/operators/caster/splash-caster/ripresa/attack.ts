import { createPrepared, type ScaledAttackTiming } from "../../../../common/actions/attack.js";
import { directAttack as splash, normalTiming } from "../attack.js";
import { selectPrimary, NORMAL_SPLASH_RADIUS } from "../targeting.js";
import type { Parameters } from "./parameters.js";
import type { Ripresa } from "./unit.js";
import { createSplashDamage } from "./talent.js";

export function directAttack(
    talent: Parameters["talent"],
    timing: ScaledAttackTiming,
    radius: number,
    scale: number,
) {
    const damage = createSplashDamage(talent);

    return splash<Ripresa>(
        timing,
        radius,
        selectPrimary,
        "HATRED",
        (battle, host, _execution, target, attackHit, count) =>
            damage(battle, host, target, "MELEE", scale, count, attackHit),
    );
}

export function normalDefinition(parameters: Parameters) {
    return directAttack(parameters.talent, normalTiming, NORMAL_SPLASH_RADIUS, 1);
}

export function createNormal(parameters: Parameters) {
    return createPrepared(normalDefinition(parameters));
}
