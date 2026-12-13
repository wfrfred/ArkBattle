import type { State as BattleState } from "../../../core/battle/index.js";
import { ref, type Ref } from "../../../core/common/ref.js";
import { Vec2 } from "../../../core/common/vector.js";
import { Direction } from "../../../core/geometry/direction.js";
import type { Occupancy } from "../../../core/unit/capability/occupancy/index.js";
import { push, shiftable, type Shifter } from "../../../core/unit/capability/shifting/index.js";
import type { Unit } from "../../../core/unit/index.js";

export function directionalPush(
    battle: BattleState,
    host: Ref<Unit & Occupancy & Shifter>,
    target: Ref<Unit>,
    force: number,
): BattleState {
    const current = target.get(battle);
    const attacker = host.get(battle);
    if (
        attacker?.lifecycle !== "ACTIVE" ||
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
