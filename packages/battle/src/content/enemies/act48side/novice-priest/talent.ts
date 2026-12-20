import { heal } from "../../../../core/battle/resource/hp/healing/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import * as projectiles from "../../../../core/projectile/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import { deathProjectile } from "../../mechanics/death-projectile.js";
import type { Parameters } from "./parameters.js";

interface Blessing {
    readonly selector: Unit & Sided;
    readonly power: number;
    readonly expiresAt: number;
}

export function blessing({ healRadius, healScale }: Parameters) {
    const expire: NonNullable<projectiles.Definition<Blessing>["onTick"]> = (battle, self) =>
        battle.tick >= self.state.expiresAt
            ? projectiles.remove(battle, ref(self), "EXPIRED")
            : battle;
    const healing: projectiles.Definition<Blessing> = {
        id: "projectile_enemy_mncrer_heal",
        onTick: expire,
        onEnd(battle, self, reason) {
            if (reason !== "EXPIRED") {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, null);
            const { selector, power } = self.state;
            const targets = all(battle)
                .filter(
                    targeting.healing(selector, (rule) => rule === camouflageRestriction)(battle),
                )
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(self.position, [
                        { type: "CIRCLE", offset: [0, 0], radius: healRadius },
                    ]),
                )
                .map(ref)
                .toArray();

            for (const target of targets) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = heal(battle, {
                    source: null,
                    target,
                    parameters: { power, multiplier: healScale },
                }).state;
            }

            return battle;
        },
    };
    // 卫戍协议没有提供 trap_pirene_init 的喷泉，水弹仍独立发射和到期。
    const water: projectiles.Definition<Blessing> = {
        id: "projectile_enemy_mncrer_heal_water",
        onTick: expire,
    };

    return deathProjectile("novice-priest/blessing", (battle, source) => {
        const state = {
            selector: source,
            power: resolveAttack(battle, source),
            expiresAt: battle.tick + 21,
        };

        for (const definition of [healing, water]) {
            const created = projectiles.initialize(battle, {
                definition,
                position: source.position,
                side: source.side.value,
                state,
            });
            battle = projectileEvent.launch(created.state, created.value, ref(source));
        }

        return battle;
    });
}
