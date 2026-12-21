import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { applyColdForAlly, applyColdForEnemy } from "../../../../core/effects/abnormal/index.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { hasSide, type Sided } from "../../../../core/unit/capability/classification/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import { canReceiveHp, living } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import { deathProjectile } from "../../mechanics/death-projectile.js";
import type { Parameters } from "./parameters.js";

interface Blast {
    readonly selector: Unit & Sided;
    readonly power: number;
    readonly expiresAt: number;
}

export function explosion({ blastScale, coldTicks }: Parameters) {
    const definition: projectiles.Definition<Blast> = {
        id: "projectile_enemy_krgrg",
        onTick: (battle, self) =>
            battle.tick >= self.state.expiresAt
                ? projectiles.remove(battle, ref(self), "EXPIRED")
                : battle,
        onEnd(battle, self, reason) {
            if (reason !== "EXPIRED") {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, null);
            const { selector, power } = self.state;
            const targets = all(battle)
                .filter(living)
                .filter(hasSide)
                .filter(isPresent)
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(
                    allowsRestrictions(battle, selector, (rule) => rule === camouflageRestriction),
                )
                .filter(
                    targeting.inRange(self.position, [
                        { type: "CIRCLE", offset: [0, 0], radius: 1.65 },
                    ]),
                )
                .map(ref)
                .toArray();

            for (const target of targets) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const cold =
                    target.get(battle)!.side.value === "ENEMY"
                        ? applyColdForEnemy
                        : applyColdForAlly;
                battle = cold(battle, target, ref(selector), coldTicks);

                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: null,
                        killer: ref(selector),
                        target,
                        attackType: "SPLASH",
                        applyWay: "NONE",
                        attackHit: null,
                        parameters: { type: "ARTS", attack: { power, multiplier: blastScale } },
                    }),
                ).state;
            }

            return battle;
        },
    };

    return deathProjectile("icefield-arts-guard/explosion", (battle, source) => {
        const created = projectiles.initialize(battle, {
            definition,
            position: source.position,
            side: source.side.value,
            state: {
                selector: source,
                power: resolveAttack(battle, source),
                expiresAt: battle.tick + 36,
            },
        });

        return projectileEvent.launch(created.state, created.value, null);
    });
}
