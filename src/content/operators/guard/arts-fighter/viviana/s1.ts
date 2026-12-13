import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref } from "../../../../../core/common/ref.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, setHook, update } from "../../../../../core/unit/index.js";
import { faceTarget, type ScaledAttackTiming } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { hasMelee, melee } from "../../../../common/targeting.js";
import { artsOutput } from "../attack.js";
import {
    consecutive,
    expandedReach,
    normalReach,
    normalTiming,
    reselectAndStrike,
} from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Viviana } from "./unit.js";

interface Mode {
    readonly charged: boolean;
}

const doubleStrike = consecutive(normalTiming, 2);
const tripleStrike = consecutive(normalTiming, 3);

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    const reach = expandedReach(skill.range);

    function prepare(battle: BattleState, self: Viviana, timing: ScaledAttackTiming) {
        return {
            state: battle,
            value: {
                targets: melee(battle, self, resolveRange(self), 1),
                timing,
                hitType: "ARTS" as const,
                data: {},
            },
        };
    }

    const base = replacement.create<object, object, Viviana>({
        id: "normal-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        initialize: (state) => ({ state, value: {} }),
        skill,
        normal: {
            prepare: (battle, host) => prepare(battle, host.get(battle)!, normalTiming),
            onStart: faceTarget,
            output: artsOutput,
        },
        enhanced: {
            hasTarget: (battle, self) => hasMelee(battle, self, resolveRange(self)),
            prepare(battle, host) {
                const self = host.get(battle)!;
                const { state } = self.skill;
                const charged =
                    self.skill.definition === definition &&
                    "charged" in state &&
                    state.charged === true;

                return prepare(battle, self, charged ? tripleStrike : doubleStrike);
            },
            onStart: faceTarget,
            output: (battle, host, self) => reselectAndStrike(battle, host, self, 1, skill.scale),
        },
    });
    const definition: skills.Definition<Mode, object, Viviana> = {
        ...base.skill,
        initialize: (state) => ({ state, value: { charged: false } }),
        onEnter(battle, host, self) {
            const identity = ref(self);
            const charge: skills.Hook<skills.Recovered | skills.Modified> = {
                id: "viviana/charge",
                priority: 0,
                invoke(state, { event }) {
                    const current = identity.get(state);
                    if (
                        event.current === skill.sp.capacity &&
                        current !== undefined &&
                        !current.state.charged
                    ) {
                        state = skills.setState(state, identity, { charged: true });
                        state = update(state, host, reach);
                    }

                    return { state, value: undefined };
                },
            };

            return update(
                battle,
                host,
                compose(setHook(skills.spRecovered, charge), setHook(skills.spModified, charge)),
            );
        },
        activation: {
            ...base.skill.activation!,
            onStart(battle, host, _self, identity) {
                const current = identity.get(battle)!;

                return current.state.charged
                    ? skills.modify(battle, host, -current.sp!.value, true).state
                    : battle;
            },
            onEnd(battle, host, _self, identity) {
                if (!identity.get(battle)!.state.charged) {
                    return battle;
                }

                battle = skills.setState(battle, identity, { charged: false });

                return update(battle, host, normalReach(host.get(battle)!));
            },
        },
    };

    return { attack: base.action, skill: definition };
}
