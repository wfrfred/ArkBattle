import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { chain as compare } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import * as chain from "../../../common/chain.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import { hatred } from "../../../common/targeting.js";
import type { Host } from "../../common/attack.js";
import { deal } from "../../common/elemental-damage.js";
import type { Parameters } from "./parameters.js";

type Target = Unit & Vitality;

interface Snapshot {
    readonly source: Unit & Host;
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

export function createLauncher({
    jumpRadius,
    maxTargets,
    jumpMultiplier,
    elementRatio,
}: Parameters) {
    return tracking.standard<Unit & Host, Target, Snapshot>(
        { id: "projectile_enemy_dkmage", speedPerSecond: 15, lifetimeTicks: secondsToTicks(10) },
        (battle, self, reason) => {
            if (reason !== "ARRIVED") {
                return battle;
            }

            const { source, snapshot } = self.state;
            const candidates = all(battle)
                .filter(targeting.damage(source.get(battle) ?? snapshot.source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]));
            const order = hatred(battle);

            function nearest(position: WorldPosition, history: readonly Ref<Target>[]) {
                return chain.selectUnvisited(
                    candidates.filter(
                        targeting.inRange(position, [
                            { type: "CIRCLE", offset: [0, 0], radius: jumpRadius },
                        ]),
                    ),
                    compare(targeting.distance(position), order),
                    history,
                );
            }

            const first = nearest(self.position, []);
            if (first === undefined) {
                return battle;
            }

            const targets = chain.path(
                first,
                (previous, history) => nearest(previous.position, history),
                maxTargets,
            );

            for (const { target, multiplier } of chain.attenuate(targets, jumpMultiplier)) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = projectileEvent.impact(battle, self, target, target.get(battle)!.position);
                const caster = source.get(battle);
                const power = caster === undefined ? snapshot.power : resolveAttack(battle, caster);
                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: caster === undefined ? null : source,
                        killer: source,
                        target,
                        applyWay: "RANGED",
                        attackHit: snapshot.attackHit,
                        parameters: { type: "ARTS", attack: { power, multiplier } },
                    }),
                ).state;
                battle = deal(
                    battle,
                    source.get(battle) === undefined ? null : source,
                    target,
                    "NECROSIS",
                    power * multiplier * elementRatio,
                );
            }

            return battle;
        },
    );
}
