import type { State as BattleState } from "../../../../core/battle/index.js";
import * as ep from "../../../../core/battle/resource/ep/damage/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { sort } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import { secondsToTicks, TICKS_PER_SECOND } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { roundHit, type AttackDefinition } from "../../../common/actions/attack.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import { hatred } from "../../../common/targeting.js";
import { deal } from "../../common/elemental-damage.js";
import { arrivalSplashTargets } from "../../common/projectile.js";
import { scheduleNextShot } from "../../mechanics/multi-ranged-attack.js";
import { depress } from "../reverberation/resonance.js";
import type { SimulatedPipe } from "./unit.js";

interface Shot {
    readonly launcher: SimulatedPipe;
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

function attackAtImpact(battle: BattleState, source: Ref<SimulatedPipe>, snapshot: Shot) {
    const owner = source.get(battle);

    return owner?.lifecycle === "ACTIVE"
        ? { source, power: resolveAttack(battle, owner) }
        : { source: null, power: snapshot.power };
}

function surroundingNecrosis(
    battle: BattleState,
    source: Ref<SimulatedPipe>,
    snapshot: Shot,
    center: Unit,
    ratio: number,
) {
    const owner = source.get(battle);

    const nearby = all(battle)
        .filter(
            targeting.elementDamage(owner?.lifecycle === "ACTIVE" ? owner : snapshot.launcher)(
                battle,
            ),
        )
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(
            targeting.inRange(center.position, [{ type: "CIRCLE", offset: [0, 0], radius: 1.8 }]),
        );

    for (const target of sort(nearby, hatred(battle)).map(ref)) {
        const attack = attackAtImpact(battle, source, snapshot);

        battle = ep.deal(battle, {
            source: attack.source,
            target,
            nature: "DAMAGE",
            attackType: "NONE",
            applyWay: "NONE",
            parameters: { type: "NECROSIS", power: attack.power * ratio },
        }).state;
    }

    return battle;
}

export function volley(
    string: boolean,
    epRatio: number | null,
): AttackDefinition<SimulatedPipe>["output"] {
    const launch = tracking.standard<SimulatedPipe, Unit & Vitality, Shot>(
        {
            id: string ? "projectile_enemy_acdumm" : "projectile_enemy_acduml",
            speedPerSecond: 10,
            lifetimeTicks: secondsToTicks(10),
        },
        (battle, self, reason) => {
            const { source, snapshot } = self.state;
            const targets = arrivalSplashTargets(battle, self, reason, [
                { type: "CIRCLE", offset: [0, 0], radius: string ? 1.6 : 1.8 },
            ]);

            for (const target of targets) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                if (epRatio !== null) {
                    if (!string) {
                        battle = surroundingNecrosis(
                            battle,
                            source,
                            snapshot,
                            target.get(battle)!,
                            epRatio,
                        );
                    }

                    const attack = attackAtImpact(battle, source, snapshot);
                    battle = deal(
                        battle,
                        attack.source,
                        target,
                        "NECROSIS",
                        attack.power * epRatio,
                    );

                    if (string) {
                        battle = depress(battle, target);
                    }
                    if (!canReceiveHp(battle, target)) {
                        continue;
                    }
                }

                const attack = attackAtImpact(battle, source, snapshot);
                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: attack.source,
                        killer: source,
                        target,
                        attackHit: snapshot.attackHit,
                        applyWay: "RANGED",
                        parameters: { type: "ARTS", attack: { power: attack.power } },
                    }),
                ).state;
            }

            return battle;
        },
    );

    return (battle, host, self, _action, index) => {
        const { round } = self.state;

        for (const target of round.targets) {
            const launcher = host.get(battle);
            if (!launcher || ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                break;
            }

            battle = launch(battle, host, target, {
                launcher,
                power: resolveAttack(battle, launcher),
                attackHit: roundHit(round),
            }).state;
        }

        return string || index === 2
            ? battle
            : scheduleNextShot(battle, self, 0.25 * TICKS_PER_SECOND);
    };
}
