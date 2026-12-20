import { createRequest, deal } from "../../../../core/battle/resource/hp/damage/index.js";
import { applyColdForAlly } from "../../../../core/effects/abnormal/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { deathBlast } from "../../mechanics/death-projectile.js";
import type { Parameters } from "./parameters.js";

export function explosion({ blastScale, coldTicks }: Parameters) {
    return deathBlast({
        id: "jet-canister/boom",
        projectileId: "projectile_enemy_winbom",
        radius: 1.55,
        hit(battle, source, target, power) {
            battle = applyColdForAlly(battle, target, source, coldTicks);

            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            return deal(
                battle,
                createRequest({
                    source: null,
                    killer: source,
                    target,
                    attackType: "SPLASH",
                    applyWay: "NONE",
                    attackHit: null,
                    parameters: { type: "ARTS", attack: { power, multiplier: blastScale } },
                }),
            ).state;
        },
    });
}
