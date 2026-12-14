import type { State as BattleState } from "../../../core/battle/index.js";
import { createRequest, deal } from "../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../core/battle/targeting/index.js";
import { camouflageRestriction } from "../../../core/effects/visibility.js";
import * as projectiles from "../../../core/projectile/index.js";
import { secondsToTicks } from "../../../core/tick.js";
import type { Sided } from "../../../core/unit/capability/classification/index.js";
import { resolveAttack, type Offense } from "../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../core/unit/index.js";

interface Blast {
    readonly selector: Unit & Sided;
    readonly power: number;
    readonly expiresAt: number;
}

const lifetime = secondsToTicks(1);

export function createBlast(attackScale: number) {
    const definition: projectiles.Definition<Blast> = {
        id: "projectile_bslime",
        onTick: (battle, self) =>
            battle.tick >= self.state.expiresAt
                ? projectiles.remove(battle, ref(self), "EXPIRED")
                : battle,
        onEnd(battle, self, reason) {
            if (reason !== "EXPIRED") {
                return battle;
            }

            const { selector, power } = self.state;
            const eligible = targeting.damage(selector, (rule) => rule === camouflageRestriction);
            const targets = all(battle)
                .filter(eligible(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(
                    targeting.inRange(self.position, [
                        { type: "CIRCLE", offset: [0, 0], radius: 1.25 },
                    ]),
                )
                .map(ref)
                .toArray();

            for (const target of targets) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const request = createRequest({
                    source: null,
                    killer: ref(selector),
                    target,
                    attackType: "SPLASH",
                    applyWay: "NONE",
                    attackHit: null,
                    parameters: { type: "PHYSICAL", attack: { power, multiplier: attackScale } },
                });
                battle = deal(battle, request).state;
            }

            return battle;
        },
    };

    return (battle: BattleState, source: Unit & Sided & Offense): BattleState => {
        const created = projectiles.initialize(battle, {
            definition,
            position: source.position,
            side: source.side.value,
            state: {
                selector: source,
                power: resolveAttack(battle, source),
                expiresAt: battle.tick + lifetime,
            },
        });

        return projectiles.add(created.state, created.value);
    };
}
