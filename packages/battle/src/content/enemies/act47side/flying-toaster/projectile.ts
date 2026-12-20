import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import {
    resolveAttack,
    sampleHit,
    type Offense,
} from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import type { Parameters } from "./parameters.js";

type Source = Unit & Sided & Offense;

interface Bomb {
    readonly launcher: Source;
    readonly power: number;
    readonly attackHit: damage.AttackHit;
    readonly remainingTicks: number;
}

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

export function createBomb({ radius, scale }: Parameters) {
    const bomb: projectiles.Definition<Bomb, Capabilities> &
        projectiles.Eliminatable["definition"] = {
        eliminatable: true,
        id: "projectile_enemy_nsbomb",
        onTick(battle, self) {
            const remainingTicks = self.state.remainingTicks - projectiles.resolveMoveScale(self);

            return remainingTicks <= 0
                ? projectiles.remove(battle, ref(self), "ARRIVED")
                : projectiles.update(battle, ref(self), {
                      state: { ...self.state, remainingTicks },
                  });
        },
        onEnd(battle, self, reason) {
            if (reason !== "ARRIVED") {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, null);
            const { launcher, power, attackHit } = self.state;
            const host = ref(launcher);
            const targets = all(battle)
                .filter(
                    targeting.damage(
                        host.get(battle) ?? launcher,
                        (rule) => rule === camouflageRestriction,
                    )(battle),
                )
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(
                    targeting.inRange(self.position, [{ type: "CIRCLE", offset: [0, 0], radius }]),
                )
                .map(ref)
                .toArray();

            for (const target of targets) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const source = host.get(battle);
                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: source === undefined ? null : host,
                        killer: host,
                        target,
                        attackHit,
                        attackType: "SPLASH",
                        applyWay: "RANGED",
                        parameters: {
                            type: "PHYSICAL",
                            attack: {
                                power: source === undefined ? power : resolveAttack(battle, source),
                                multiplier: scale,
                            },
                        },
                    }),
                ).state;
            }

            return battle;
        },
    };

    return (battle: BattleState, launcher: Source) => {
        const hit = sampleHit(battle, launcher, "PHYSICAL");
        const created = projectiles.initialize<Bomb, Capabilities, typeof bomb>(hit.state, {
            move: { contributions: [] },
            definition: bomb,
            side: launcher.side.value,
            position: launcher.position,
            state: {
                launcher,
                power: resolveAttack(battle, launcher),
                attackHit: hit.value,
                remainingTicks: secondsToTicks(0.5),
            },
        });

        return projectileEvent.launch(created.state, created.value, ref(launcher));
    };
}
