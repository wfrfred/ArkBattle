import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import { Direction } from "../../../../../core/geometry/direction.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import * as action from "../../../../../core/unit/capability/action/index.js";
import { push, shiftable } from "../../../../../core/unit/capability/shifting/index.js";
import { ref, type Unit } from "../../../../../core/unit/index.js";
import { create as createAttack, faceTarget } from "../../../../common/actions/attack.js";
import { normalAttack } from "../../../../common/output.js";
import { selectNormalMeleeTargets } from "../../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import type { WildMane } from "./unit.js";

function select(battle: BattleState, host: Ref<WildMane>) {
    const source = host.get(battle)!;

    return {
        state: battle,
        value: selectNormalMeleeTargets(battle, source, source.range.tiles, 1),
    };
}

const normal = createAttack<WildMane>({
    id: "normal-attack",
    tags: [ATTACK_BEHAVIOR],
    period: { type: "ATTACK_SPEED" },
    applyWay: "MELEE",
    timing: {
        type: "ATTACK_SPEED",
        beginTicks: 0,
        durationTicks: 30,
        triggers: [{ type: "RELEASE", offsetTicks: 9 }],
        minScale: 0.1,
        maxScale: 2,
    },
    onStart: faceTarget,
    select,
    output: (battle, host, self) =>
        normalAttack(battle, host, self.state.targets[0], "MELEE", "PHYSICAL").state,
});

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

function charge(force: number) {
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

            return host.get(battle)?.lifecycle === "ACTIVE" &&
                action.ref(execution).get(battle)?.lifecycle === "ACTIVE"
                ? normalAttack(battle, host, target, "MELEE", "PHYSICAL").state
                : battle;
        },
    });
}

export function create(
    skill: Parameters["skill"],
): Pick<WildMane["definition"]["action"], "definitions" | "select"> {
    if (skill.type === "S1") {
        return { definitions: [normal] };
    }

    const special = charge(skill.charge.force);

    return {
        definitions: [normal, special],
        select: (battle, self) => ({
            state: battle,
            value: [self.skill.activation?.lifecycle === "ACTIVE" ? special.id : normal.id],
        }),
    };
}
