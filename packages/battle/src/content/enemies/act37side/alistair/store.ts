import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { World } from "../../../../core/geometry/coordinate.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttackPeriod } from "../../../../core/unit/capability/action/index.js";
import { hasSide, type Sided } from "../../../../core/unit/capability/classification/index.js";
import {
    hasOffense,
    resolveAttack,
    type Offense,
} from "../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, remove, type Unit } from "../../../../core/unit/index.js";
import { create, reportStart } from "../../../common/actions/timed.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import { selectRangedTarget } from "../../common/targeting.js";
import { enemyIds } from "../londinium-equipment/parameters.js";
import type { Mode } from "./parameters.js";
import { raiseShield } from "./shield.js";
import { summonEcho } from "./summons/golden-echo.js";
import type { Alistair } from "./unit.js";

const blade = "enemy_10028_vtswd";

function available(battle: BattleState, includeBlades: boolean) {
    return all(battle)
        .filter(living)
        .filter(isPresent)
        .filter(
            (unit) =>
                enemyIds.some((id) => id === unit.definition.id) &&
                (includeBlades || unit.definition.id !== blade),
        );
}

export function canStore(battle: BattleState, inRange: boolean) {
    return available(battle, inRange).some(() => true);
}

interface Shot {
    readonly power: number;
    readonly multiplier: number;
}

const launch = singleTarget.create<Unit & Sided & Offense, Shot>(
    {
        id: "projectile_enemy_vtlionk_s2",
        speedPerSecond: 6,
        lifetimeTicks: secondsToTicks(10),
    },
    (battle, host, target, shot) =>
        damage.deal(
            battle,
            damage.createRequest({
                source: host.get(battle) ? host : null,
                killer: host,
                target,
                attackHit: null,
                applyWay: "NONE",
                parameters: {
                    type: "PHYSICAL",
                    attack: { power: shot.power, multiplier: shot.multiplier },
                },
            }),
        ).state,
);

export function createStore(skill: Mode["store"], radius: number) {
    return create<object, { readonly includeBlades: boolean }, Alistair, "ACTIVATE">({
        id: skill.id,
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: 0 },
        scalePeriod: (_battle, unit) => resolveAttackPeriod(unit),
        initialize: (state) => ({ state, value: {} }),
        prepare(battle, host) {
            const inRange =
                selectRangedTarget(battle, host.get(battle)!, radius, ["GROUND", "AIR"]).length > 0;
            const includeBlades =
                inRange && available(battle, true).some((item) => item.definition.id === blade);

            return {
                state: battle,
                value: {
                    round: { includeBlades },
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 100,
                        minScale: 0.1,
                        maxScale: 1,
                        triggers: [{ type: "ACTIVATE", offsetTicks: 49 }],
                    },
                },
            };
        },
        onStart: reportStart,
        onTrigger(battle, host, self) {
            const items = topK(
                available(battle, self.state.round.includeBlades),
                skill.count,
                (a, b) => b.ref.id - a.ref.id,
            );

            for (const selected of items) {
                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                const item = ref(selected).get(battle);
                if (!item || !living(item) || !isPresent(item)) {
                    continue;
                }
                switch (item.definition.id) {
                    case blade: {
                        const target = selectRangedTarget(battle, host.get(battle)!, radius, [
                            "GROUND",
                            "AIR",
                        ])[0];
                        if (target && hasOffense(item) && hasSide(item)) {
                            battle = launch(battle, ref(item), target, {
                                power: resolveAttack(battle, item),
                                multiplier: skill.multiplier,
                            });
                        }

                        break;
                    }

                    case "enemy_10029_vtshld":
                        battle = raiseShield(battle, host, skill);
                        break;

                    case "enemy_10030_vtwand":
                        battle = summonEcho(battle, World.toTile(item.position));
                        break;
                }

                battle = remove(battle, ref(item), { reason: "DEATH", killer: host });
            }

            return battle;
        },
    });
}
