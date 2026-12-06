import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../../core/unit/index.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import { hasNormalMeleeTarget, selectNormalMeleeTargets } from "../../../common/targeting.js";
import {
    createPrepared,
    faceTarget,
    type Attack,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";

import {
    ref as actionRef,
    setState,
    type CapabilityDefinition,
} from "../../../../../core/unit/capability/action/index.js";
import type { Blocker } from "../../../../../core/unit/capability/blocking/index.js";
import type { Classification } from "../../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { resolveAttack, type Offense } from "../../../../../core/unit/capability/offense/index.js";
import type { Range } from "../../../../../core/unit/capability/range/index.js";
import { allows } from "../../../../../core/restriction.js";
import type { Melantha } from "./unit.js";

export interface State {
    readonly inSession: boolean;
}

type Host = Classification & Occupancy & Blocker & Offense & Range;

const timing: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 15,
    durationTicks: 30,
    triggers: [{ type: "RELEASE", offsetTicks: 14 }],
    minScale: 0,
    maxScale: null,
};

function createAttack(): Attack<State, object, Host> {
    return createPrepared<State, object, Host>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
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
            const targets = selectNormalMeleeTargets(battle, self, self.range.tiles, 1);

            return {
                state: battle,
                value:
                    targets.length === 0
                        ? null
                        : {
                              targets,
                              timing: action.state.inSession
                                  ? { ...timing, beginTicks: 0 }
                                  : timing,
                              data: {},
                          },
            };
        },
        output: (battle, host, self) => {
            const receiver = self.state.round.targets[0].get(battle);
            if (receiver === undefined || !living(receiver)) {
                return battle;
            }

            const source = host.get(battle)!;
            const request = createRequest({
                source: host,
                target: ref(receiver),
                applyWay: "MELEE",
                parameters: { type: "PHYSICAL", attack: { power: resolveAttack(battle, source) } },
            });

            return applyDamage(request, calculateDamage(battle, request, null), null).state;
        },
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
                    battle = setState(battle, actionRef(current), { inSession: false });
                }

                return { state: battle, value: [] };
            }

            return { state: battle, value: [attack.id] };
        },
    };
}
