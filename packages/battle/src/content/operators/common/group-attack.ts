import type { State as BattleState } from "../../../core/battle/index.js";
import { blocker, type Blocker } from "../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../core/unit/capability/occupancy/index.js";
import type { Offense } from "../../../core/unit/capability/offense/index.js";
import { resolveRange, type Range } from "../../../core/unit/capability/range/index.js";
import type { Unit } from "../../../core/unit/index.js";
import { create, faceTarget, type ScaledAttackTiming } from "../../common/actions/attack.js";
import { type hatred, melee } from "../../common/targeting.js";
import { strikeTargets } from "./attack.js";

type Host = Sided & Occupancy & Blocker & Range;

export function selectByBlockCapacity(
    battle: BattleState,
    source: Unit & Host,
    compare: ReturnType<typeof hatred>,
) {
    const capacity = blocker.resolveCapacity(source.definition.blocker, source.blocker);

    return melee(battle, source, resolveRange(source), Math.max(1, capacity), compare);
}

export function createGroupAttack(id: string, timing: ScaledAttackTiming, compare: typeof hatred) {
    return create<Host & Offense>({
        id,
        hitType: "PHYSICAL",
        normalAttack: true,
        applyWay: "MELEE",
        period: { type: "ATTACK_SPEED" },
        timing,
        onStart: faceTarget,
        select: (battle, host) => ({
            state: battle,
            value: selectByBlockCapacity(battle, host.get(battle)!, compare(battle)),
        }),
        output: (battle, host, self) => strikeTargets(battle, host, self, 1),
    });
}
