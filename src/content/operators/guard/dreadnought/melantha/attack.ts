import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import { hasNormalMeleeTarget, selectNormalMeleeTargets } from "../../../common/targeting.js";
import * as output from "../../../../common/output.js";
import { createWithState, faceTarget, type Attack } from "../../../../common/actions/attack.js";
import type { AttackSpeedTiming } from "../../../../common/actions/timing.js";
import {
    ref,
    setState,
    type CapabilityDefinition,
} from "../../../../../core/unit/capability/action/index.js";
import type { Blocker } from "../../../../../core/unit/capability/blocking/index.js";
import type { Classification } from "../../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import type { Offense } from "../../../../../core/unit/capability/offense/index.js";
import type { Range } from "../../../../../core/unit/capability/range/index.js";
import { allows } from "../../../../../core/restriction.js";
import type { Melantha } from "./unit.js";

export interface State {
    readonly inSession: boolean;
}

type Host = Classification & Occupancy & Blocker & Offense & Range;

const timing: AttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 15,
    durationTicks: 30,
    triggers: [{ type: "RELEASE", offsetTicks: 14 }],
    minScale: 0,
    maxScale: null,
};

function createAttack(): Attack<State, object, Host> {
    return createWithState<State, object, Host>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        initialize: (battle) => ({ state: battle, value: { inSession: false } }),
        prepare: (battle) => ({ state: battle, value: {} }),
        timing: (_battle, _host, self) =>
            self.state.inSession ? { ...timing, beginTicks: 0 } : timing,
        onStart(battle, host, self, action) {
            battle = setState(battle, action, { inSession: true });

            return faceTarget(battle, host, self);
        },
        onEnd: (battle, _host, _self, action, end) =>
            end.type === "CANCELLED" ? setState(battle, action, { inSession: false }) : battle,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        select(battle, source) {
            const self = source.get(battle);
            if (self === undefined) {
                return { state: battle, value: [] };
            }

            return {
                state: battle,
                value: selectNormalMeleeTargets(battle, self, self.range.tiles, 1),
            };
        },
        output: (battle, host, self) =>
            output.normalAttack(battle, {
                source: host,
                target: self.state.targets[0],
                applyWay: "MELEE",
                type: "PHYSICAL",
            }).state,
    });
}

export function createNormal(): Pick<CapabilityDefinition<Melantha>, "definitions" | "select"> {
    const attack = createAttack();

    return {
        definitions: [attack],
        select(battle, self) {
            const current = self.action.actions.get(attack)!;
            if (
                !hasNormalMeleeTarget(battle, self, self.range.tiles) ||
                !allows(battle, { self, definition: attack }, self.action.restrictions)
            ) {
                if (current.execution === null && current.state.inSession) {
                    battle = setState(battle, ref(current), { inSession: false });
                }

                return { state: battle, value: [] };
            }

            return { state: battle, value: [attack.id] };
        },
    };
}
