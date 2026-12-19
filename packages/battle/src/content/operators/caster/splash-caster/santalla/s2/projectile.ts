import type { State as BattleState } from "../../../../../../core/battle/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { applyColdForEnemy } from "../../../../../../core/effects/abnormal/index.js";
import type { WorldPosition } from "../../../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../../../core/projectile/index.js";
import { resolveAttack } from "../../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../../core/unit/capability/vitality/index.js";
import * as projectileEvent from "../../../../../common/projectiles/event.js";
import { splashTargets } from "../../targeting.js";
import type { Santalla } from "../unit.js";
import type { Parameters } from "../parameters.js";

interface Ice {
    readonly source: Ref<Santalla>;
    readonly caster: Santalla;
    readonly attack: number;
    readonly attackHit: damage.AttackHit;
    readonly impactTick: number;
}

export function launcher(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    const definition: projectiles.Definition<Ice> = {
        id: "projectile_chr_sntlla_s2",
        onTick: (battle, self) =>
            battle.tick < self.state.impactTick
                ? battle
                : projectiles.remove(battle, ref(self), "EXPIRED"),
        onEnd(battle, self, reason) {
            if (reason !== "EXPIRED") {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, null);
            const { source, caster, attack, attackHit } = self.state;
            const targets = splashTargets(
                battle,
                source.get(battle) ?? caster,
                self.position,
                1.5,
                true,
            )
                .map(ref)
                .toArray();

            for (const target of targets) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = applyColdForEnemy(
                    battle,
                    target,
                    source.get(battle) ? source : null,
                    skill.coldTicks,
                );
                const current = source.get(battle);
                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: current ? source : null,
                        target,
                        attackHit,
                        applyWay: "RANGED",
                        parameters: {
                            type: "ARTS",
                            attack: {
                                power: current ? resolveAttack(battle, current) : attack,
                                multiplier: skill.scale,
                            },
                        },
                    }),
                ).state;
            }

            return battle;
        },
    };

    return (
        battle: BattleState,
        source: Ref<Santalla>,
        position: WorldPosition,
        attackHit: damage.AttackHit,
    ) => {
        const caster = source.get(battle)!;
        const ice = projectiles.initialize<Ice, object, typeof definition>(battle, {
            definition,
            position,
            side: caster.side.value,
            state: {
                source,
                caster,
                attack: resolveAttack(battle, caster),
                attackHit,
                impactTick: battle.tick + 18,
            },
        });

        return projectileEvent.launch(ice.state, ice.value, source);
    };
}
