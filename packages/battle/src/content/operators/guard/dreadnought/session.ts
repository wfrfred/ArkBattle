import type { State as BattleState } from "../../../../core/battle/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import {
    ref as actionRef,
    type ActionCapability,
    type CapabilityDefinition,
} from "../../../../core/unit/capability/action/index.js";
import type { Blocker } from "../../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import type { Offense } from "../../../../core/unit/capability/offense/index.js";
import { resolveRange, type Range } from "../../../../core/unit/capability/range/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import {
    resetAttack,
    createPrepared,
    type Attack,
    type ScaledAttackTiming,
} from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import * as session from "../../../common/actions/session.js";
import { melee } from "../../../common/targeting.js";
import { hasMeleeTarget } from "../../common/attack.js";

type Host = Sided & Occupancy & Blocker & Offense & Range;

function createAttack(id: string, timing: ScaledAttackTiming): Attack<session.State, object, Host> {
    return createPrepared<session.State, object, Host>({
        id,
        normalAttack: true,
        initialize: session.initialize,
        onStart: session.faceTargetOnStart,
        onEnd: session.onEnd,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        prepare(battle, host, self) {
            const source = host.get(battle)!;

            return {
                state: battle,
                value: {
                    hitType: "PHYSICAL",
                    targets: melee(battle, source, resolveRange(source), 1),
                    timing: session.timing(self.state, timing),
                    data: {},
                },
            };
        },
        output: meleeOutput("PHYSICAL"),
    });
}

export function createSession(id: string, timing: ScaledAttackTiming) {
    const attack = createAttack(id, timing);

    const select: NonNullable<CapabilityDefinition<Host>["select"]> = (battle, self) =>
        session.select(battle, self, attack, hasMeleeTarget(battle, self));

    function restart(battle: BattleState, host: Ref<Unit & ActionCapability>) {
        const current = host.get(battle)!.action.actions.get(attack)!;
        battle = session.reset(battle, actionRef(current));

        return resetAttack(battle, host, attack);
    }

    return { attack, select, restart };
}
