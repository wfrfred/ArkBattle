import type { State as BattleState } from "../../../../core/battle/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { deal, createRequest } from "../../../../core/battle/resource/hp/damage/index.js";
import {
    ref as actionRef,
    setState,
    type ActionCapability,
    type CapabilityDefinition,
} from "../../../../core/unit/capability/action/index.js";
import type { Blocker } from "../../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import { resolveRange, type Range } from "../../../../core/unit/capability/range/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import { allows } from "../../../../core/restriction.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { hasMelee, melee } from "../../../common/targeting.js";
import {
    resetAttack,
    roundHit,
    createPrepared,
    faceTarget,
    type Attack,
    type ScaledAttackTiming,
} from "../../../common/actions/attack.js";

export interface State {
    readonly inSession: boolean;
}

type Host = Sided & Occupancy & Blocker & Offense & Range;

function createAttack(id: string, timing: ScaledAttackTiming): Attack<State, object, Host> {
    return createPrepared<State, object, Host>({
        id,
        normalAttack: true,
        initialize: (battle) => ({ state: battle, value: { inSession: false } }),
        onStart(battle, host, self, action) {
            battle = setState(battle, action, { inSession: true });

            return faceTarget(battle, host, self);
        },
        onEnd: (battle, _host, _self, action, end) =>
            end.type === "CANCELLED" ? setState(battle, action, { inSession: false }) : battle,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        prepare(battle, source, action) {
            const self = source.get(battle)!;
            const targets = melee(battle, self, resolveRange(self), 1);

            return {
                state: battle,
                value:
                    targets.length === 0
                        ? null
                        : {
                              hitType: "PHYSICAL",
                              targets,
                              timing: action.state.inSession
                                  ? { ...timing, beginTicks: 0 }
                                  : timing,
                              data: {},
                          },
            };
        },
        output: (battle, host, self) => {
            const target = self.state.round.targets[0];
            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            const source = host.get(battle)!;
            const request = createRequest({
                attackHit: roundHit(self.state.round),
                source: host,
                target,
                applyWay: "MELEE",
                parameters: { type: "PHYSICAL", attack: { power: resolveAttack(battle, source) } },
            });

            return deal(battle, request).state;
        },
    });
}

export function createSession(id: string, timing: ScaledAttackTiming) {
    const attack = createAttack(id, timing);

    const select: NonNullable<CapabilityDefinition<Host>["select"]> = (battle, self) => {
        const current = self.action.actions.get(attack)!;
        if (
            !hasMelee(battle, self, resolveRange(self)) ||
            !allows(battle, { self, definition: attack }, self.action.restrictions)
        ) {
            if (current.execution === null && current.state.inSession) {
                battle = setState(battle, actionRef(current), { inSession: false });
            }

            return { state: battle, value: [] };
        }

        return { state: battle, value: [attack.id] };
    };

    function restart(battle: BattleState, host: Ref<Unit & ActionCapability>) {
        const current = host.get(battle)!.action.actions.get(attack)!;
        battle = setState(battle, actionRef(current), { inSession: false });

        return resetAttack(battle, host, attack);
    }

    return { attack, select, restart };
}
