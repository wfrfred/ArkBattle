import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { filterTag } from "../../../../core/unit/capability/classification/index.js";
import {
    removePenetrationContribution,
    setPenetrationContribution,
} from "../../../../core/unit/capability/offense/index.js";
import type { SkillCapability } from "../../../../core/unit/capability/skill/index.js";
import { all, ref, update, type Unit } from "../../../../core/unit/index.js";
import { faceTarget, type AttackTiming } from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import * as replacement from "../../../common/actions/replacement.js";
import { hatred } from "../../../common/targeting.js";
import type { Host } from "../../common/attack.js";
import { trackingOutput } from "../../common/projectile.js";
import { selectBlocker } from "../../common/targeting.js";
import { isKiller } from "./forms.js";
import type { Parameters } from "./parameters.js";
import { stormOutput } from "./projectile.js";

type Attacker = Host & SkillCapability;

const prison = filterTag("prison");
const piercing = "jesselton/armorpiercing";

function targets(battle: BattleState, self: Unit & Host, p: Parameters, enhanced: boolean) {
    if (isKiller(self)) {
        return selectBlocker(battle, self);
    }

    if (!enhanced && self.blockable.relation !== null) {
        const blocker = self.blockable.relation.blocker.get(battle);
        if (blocker !== undefined && !prison(blocker)) {
            return selectBlocker(battle, self);
        }
    }

    const candidates = all(battle)
        .filter(targeting.damage(self)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]))
        .filter(
            targeting.inRange(self.position, [
                { type: "CIRCLE", offset: [0, 0], radius: p.radius },
            ]),
        )
        .filter((target) => !prison(target));

    return topK(candidates, enhanced ? p.maxTargets : 1, hatred(battle)).map(ref);
}

function timing(killer: boolean, enhanced: boolean): AttackTiming {
    const base = {
        type: "SCALED",
        beginTicks: 0,
        minScale: 0.1,
        maxScale: killer ? null : 1,
    } as const;
    if (killer && enhanced) {
        return {
            ...base,
            durationTicks: 34,
            triggers: [
                { type: "RELEASE", offsetTicks: 11 },
                { type: "OUTPUT", offsetTicks: 17 },
            ],
        };
    }

    const [durationTicks, offsetTicks] = killer ? [30, 17] : [45, 28];

    return {
        ...base,
        durationTicks: enhanced ? 62 : durationTicks,
        triggers: [{ type: "RELEASE", offsetTicks: enhanced ? 44 : offsetTicks }],
    };
}

function behavior(
    p: Parameters,
    enhanced: boolean,
): replacement.ReplacementBehavior<object, { killer: boolean }, Attacker> {
    const ranged = enhanced
        ? stormOutput(p.stunTicks)
        : trackingOutput(
              {
                  id: "projectile_enemy_jakill",
                  speedPerSecond: 10,
                  lifetimeTicks: secondsToTicks(10),
              },
              "ARTS",
          );
    const melee = meleeOutput("PHYSICAL");

    return {
        prepare(battle, host) {
            const self = host.get(battle)!;
            const killer = isKiller(self);

            return {
                state: battle,
                value: {
                    targets: targets(battle, self, p, enhanced),
                    timing: timing(killer, enhanced),
                    hitType: killer ? "PHYSICAL" : "ARTS",
                    ...(!enhanced && { variant: killer ? "MELEE" : "RANGED" }),
                    data: { killer },
                },
            };
        },
        onStart(battle, host, self) {
            battle = faceTarget(battle, host, self);

            return enhanced && self.state.round.data.killer
                ? update(
                      battle,
                      host,
                      setPenetrationContribution("PHYSICAL", "proportional", {
                          id: piercing,
                          group: null,
                          value: [modifier({ addition: p.penetration })],
                      }),
                  )
                : battle;
        },
        output(battle, host, self, action, index) {
            const hit = self.state.round.data.killer ? melee : ranged;

            return hit(battle, host, self, action, index);
        },
        onEnd(battle, host, self) {
            return enhanced && self.state.round.data.killer && host.get(battle) !== undefined
                ? update(
                      battle,
                      host,
                      removePenetrationContribution("PHYSICAL", "proportional", piercing),
                  )
                : battle;
        },
    };
}

export function createAttack(p: Parameters) {
    return replacement.create<object, { killer: boolean }, Attacker>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "ALL",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: {} }),
        skill: { id: "jesselton/charged-strike", cost: p.cost, sp: p.sp },
        normal: behavior(p, false),
        enhanced: {
            ...behavior(p, true),
            hasTarget: (battle, self) => targets(battle, self, p, true).length > 0,
        },
    });
}
