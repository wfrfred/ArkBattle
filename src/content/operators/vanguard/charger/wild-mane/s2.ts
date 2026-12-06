import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import { Direction } from "../../../../../core/geometry/direction.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import * as action from "../../../../../core/unit/capability/action/index.js";
import { push, shiftable } from "../../../../../core/unit/capability/shifting/index.js";
import { compose, ref, update, type Unit } from "../../../../../core/unit/index.js";
import {
    create as createAttack,
    faceTarget,
    resetAttack,
} from "../../../../common/actions/attack.js";
import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import type { Parameters } from "./parameters.js";
import type { WildMane } from "./unit.js";

import { create as modifier } from "../../../../../core/common/modifier.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as range from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";

import { select, type createNormal } from "./attack.js";

function directionalPush(
    battle: BattleState,
    host: Ref<WildMane>,
    target: Ref<Unit>,
    force: number,
): BattleState {
    const current = target.get(battle);
    const attacker = host.get(battle)!;
    if (
        current?.lifecycle !== "ACTIVE" ||
        !shiftable.hasShiftable(current) ||
        attacker.occupancy.direction === null
    ) {
        return battle;
    }

    const radial = Vec2.sub(current.position, attacker.position);
    const direction = Direction.vector(attacker.occupancy.direction);
    const distance = Vec2.length(radial);
    const projection = Vec2.dot(radial, direction);
    const aligned = distance > 0.25 && projection >= Math.SQRT1_2 * distance;

    return push(battle, host, ref(current), {
        forceLevel: force - (aligned ? 0 : 2),
        direction: aligned ? direction : radial,
    }).state;
}

function chargeAttack(force: number) {
    return createAttack<WildMane>({
        id: "charge-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 36,
            triggers: [{ type: "RELEASE", offsetTicks: 15 }],
            minScale: 0.1,
            maxScale: 2,
        },
        onStart: faceTarget,
        select,
        output(battle, host, execution) {
            const target = execution.state.targets[0];
            battle = directionalPush(battle, host, target, force);

            const source = host.get(battle);
            if (
                source?.lifecycle !== "ACTIVE" ||
                action.ref(execution).get(battle)?.lifecycle !== "ACTIVE"
            ) {
                return battle;
            }

            const receiver = target.get(battle);
            if (receiver === undefined || !living(receiver)) {
                return battle;
            }

            const request = createRequest({
                source: host,
                target: ref(receiver),
                applyWay: "MELEE",
                parameters: {
                    type: "PHYSICAL",
                    attack: { power: offense.resolveAttack(battle, source) },
                },
            });

            return applyDamage(request, calculateDamage(battle, request, null), null).state;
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
