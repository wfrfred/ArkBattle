import * as rng from "../../../../../core/battle/rng.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { duration, install } from "../../../../../core/effect/index.js";
import { stun } from "../../../../../core/effects/abnormal/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as range from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { create, faceTarget, resetAttack, roundHit } from "../../../../common/actions/attack.js";
import { normalMeleeSlot } from "../../../common/attack.js";
import { select, skillTiming, strike } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Pallas } from "./unit.js";

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>, normal: string) {
    const { id, cost, sp } = skill;
    const hit = strike(1);
    const attack = create<Pallas>({
        ...normalMeleeSlot,
        id: "pallas/whip-of-faith",
        timing: skillTiming,
        hitType: "PHYSICAL",
        onStart: faceTarget,
        select: select(1),
        output(battle, host, self, action, segment) {
            const target = self.state.round.targets[0];
            if (roundHit(self.state.round) === "HIT" && canReceiveHp(battle, target)) {
                const rolled = rng.chance(battle, skill.stunChance);
                battle = rolled.state;

                if (rolled.value) {
                    battle = install(battle, target, stun, {
                        source: host,
                        scopes: [],
                        enabled: true,
                        resistable: true,
                        durable: false,
                        expiration: duration(skill.stunTicks),
                    }).state;
                }
            }

            return hit(battle, host, self, action, segment);
        },
    });
    const bonus = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        range.setForwardExtendContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.forward })],
        }),
    );
    const clear = compose(
        offense.removeAttackContribution(id),
        range.removeForwardExtendContribution(id),
    );
    const definition = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) => resetAttack(update(battle, host, bonus), host, attack),
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, normal),
        },
    } satisfies Definition<object, object, Pallas>;

    return { attack, skill: definition };
}
