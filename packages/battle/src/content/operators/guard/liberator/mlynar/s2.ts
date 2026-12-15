import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as range from "../../../../../core/unit/capability/range/index.js";
import { finish } from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { createPrepared, faceTarget } from "../../../../common/actions/attack.js";
import { melee } from "../../../../common/targeting.js";
import { normalMeleeSlot } from "../../../common/attack.js";
import { clearCharge } from "../trait.js";
import { strike } from "./attack.js";
import { mode } from "./mode.js";
import type { Parameters } from "./parameters.js";
import type { Mlynar } from "./unit.js";

interface State {
    readonly kills: number;
}

export function createS2(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S2" }>,
) {
    const id = "mlynar/s2";
    const attack = createPrepared<State, object, Mlynar>({
        ...normalMeleeSlot,
        id,
        initialize: (battle) => ({ state: battle, value: { kills: 0 } }),
        prepare(battle, host) {
            const self = host.get(battle)!;

            return {
                state: battle,
                value: {
                    hitType: "PHYSICAL",
                    data: {},
                    targets: melee(battle, self, range.resolveRange(self), 1),
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 48,
                        minScale: 0.1,
                        maxScale: null,
                        triggers: [
                            { type: "RELEASE", offsetTicks: 8 },
                            { type: "OUTPUT", offsetTicks: 17 },
                        ],
                    },
                },
            };
        },
        onStart: faceTarget,
        output: (battle, host, self, action) => strike(battle, host, self, action, skill.scale),
    });
    const enter = compose(
        range.setTiles(skill.range),
        actions.setIntervalContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.intervalTicks })],
        }),
    );
    const leave = compose(range.setTiles(parameters.range), actions.removeIntervalContribution(id));
    const definition = mode(parameters.charge, skill, id, {
        operations: { STOP: (battle, _host, self) => finish(battle, ref(self)) },
        onStart(battle, host) {
            const current = host.get(battle)!.action.actions.get(attack)!;
            battle = actions.setState(battle, ref(current), { kills: 0 });

            return update(battle, host, enter);
        },
        onEnd(battle, host, _self, skillRef) {
            if (host.get(battle)!.action.actions.get(attack)!.state.kills === 0) {
                battle = clearCharge(battle, skillRef);
            }

            return update(battle, host, leave);
        },
    });

    return { attack, definition };
}
