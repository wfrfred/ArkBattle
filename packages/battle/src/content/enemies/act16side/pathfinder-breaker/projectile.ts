import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { roundHit, type AttackDefinition } from "../../../common/actions/attack.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import type { Parameters } from "./parameters.js";
import type { PathfinderBreaker } from "./unit.js";

interface Shell {
    readonly selector: PathfinderBreaker;
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

export function shot({ scale }: Parameters): AttackDefinition<PathfinderBreaker>["output"] {
    const launch = tracking.standard<PathfinderBreaker, Unit & Vitality, Shell>(
        {
            id: "projectile_enemy_cansld",
            speedPerSecond: 4,
            lifetimeTicks: secondsToTicks(10),
        },
        (battle, self, reason) => {
            if (reason === "ELIMINATED") {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, null);
            const { source: host, snapshot } = self.state;
            const selector = host.get(battle) ?? snapshot.selector;
            const targets = all(battle)
                .filter(
                    targeting.damage(selector, (rule) => rule === camouflageRestriction)(battle),
                )
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(self.position, [
                        { type: "BOX", offset: [0, 0], halfExtents: [1.5, 1.5] },
                    ]),
                )
                .map(ref)
                .toArray();

            for (const target of targets) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const source = host.get(battle);
                const power = source === undefined ? snapshot.power : resolveAttack(battle, source);
                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: source === undefined ? null : host,
                        killer: host,
                        target,
                        attackHit: snapshot.attackHit,
                        applyWay: "RANGED",
                        parameters: { type: "PHYSICAL", attack: { power, multiplier: scale } },
                    }),
                ).state;
            }

            return battle;
        },
    );

    return (battle, host, self) => {
        const { round } = self.state;
        const selector = host.get(battle)!;

        return launch(battle, host, round.targets[0], {
            selector,
            power: resolveAttack(battle, selector),
            attackHit: roundHit(round),
        }).state;
    };
}
