import type { State as BattleState } from "../../../../../core/battle/index.js";
import { createRequest, deal } from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as action from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as range from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import {
    roundHit,
    create as createAttack,
    faceTarget,
    resetAttack,
} from "../../../../common/actions/attack.js";
import { directionalPush } from "../../../../common/effects/directional-push.js";
import { select, type createNormal } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { WildMane } from "./unit.js";

function chargeAttack(force: number) {
    return createAttack<WildMane>({
        id: "wild-mane/charge-attack",
        hitType: "PHYSICAL",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 36,
            triggers: [{ type: "RELEASE", offsetTicks: 15 }],
            minScale: 0.1,
            maxScale: null,
        },
        onStart: faceTarget,
        select,
        output(battle, host, execution) {
            const target = execution.state.round.targets[0];
            battle = directionalPush(battle, host, target, force);

            const source = host.get(battle);
            if (
                source?.lifecycle !== "ACTIVE" ||
                action.ref(execution).get(battle)?.lifecycle !== "ACTIVE"
            ) {
                return battle;
            }

            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            const request = createRequest({
                attackHit: roundHit(execution.state.round),
                source: host,
                target,
                applyWay: "MELEE",
                parameters: {
                    type: "PHYSICAL",
                    attack: { power: offense.resolveAttack(battle, source) },
                },
            });

            return deal(battle, request).state;
        },
    });
}

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normal: ReturnType<typeof createNormal>,
) {
    const { id, sp, durationTicks } = skill;
    const attack = chargeAttack(skill.charge.force);
    const cost = skill.cost;
    const base = {
        id,
        initialize: (state: BattleState) => ({ state, value: {} }),
    };
    const activation = {
        requirement: cost,
        cost,
        ignoreRestrictions: [],
        initialize: () => ({ state: {}, duration: { type: "TIME" as const, durationTicks } }),
    };

    const { charge } = skill;
    const boost = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: charge.attack })],
        }),
        range.setTiles(charge.range),
    );
    const clear = offense.removeAttackContribution(id);

    const definition: skills.Definition<object, object, WildMane> = {
        ...base,
        sp,
        activation: {
            ...activation,
            trigger: "MANUAL",
            startup: null,
            onStart(state, host) {
                state = update(state, host, boost);

                return resetAttack(state, host, attack);
            },
            onEnd(state, host) {
                const current = host.get(state)!;
                state = update(
                    state,
                    host,
                    compose(clear, range.setTiles(current.definition.range.tiles)),
                );

                return resetAttack(state, host, normal);
            },
        },
    };

    return { attack, skill: definition };
}
