import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as ep from "../../../../../core/battle/resource/ep/damage/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { Hooks } from "../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasElemental } from "../../../../../core/unit/capability/elemental/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import type { Storage } from "./attack.js";
import type { Ebenholz } from "./unit.js";

export function necrosis(ratio: number | null) {
    if (ratio === null) {
        return Hooks.empty();
    }

    return Hooks.empty().set(damage.sourceOutput, {
        id: "ebenholz/necrosis",
        priority: 0,
        accepts: (_battle, { basis }) => basis.type === "ARTS",
        invoke(battle, { request }, value) {
            const target = request.target.get(battle);
            if (value > 0 && target && hasElemental(target)) {
                const basis: ep.Parameters = { type: "NECROSIS", power: value * ratio };
                battle = ep.apply({
                    state: battle,
                    request: {
                        source: request.source,
                        target: ref(target),
                        attackType: "NONE",
                        applyWay: "NONE",
                        nature: "DAMAGE",
                        parameters: basis,
                    },
                    value: { basis, initial: { type: "FIXED", amount: basis.power } },
                }).state;
            }

            return { state: battle, value };
        },
    });
}

export function inspection(
    speed: number | null,
    charge: Storage,
): Pick<skills.Definition<{ born: number }, object, Ebenholz>, "initialize" | "onTick"> {
    const initialize = (battle: BattleState) => ({
        state: battle,
        value: { born: battle.tick },
    });
    if (speed === null) {
        return { initialize };
    }

    const id = "ebenholz/msc-y";
    const interval = secondsToTicks(0.3);
    const add = actions.setSpeedContribution({
        id,
        group: null,
        value: [modifier({ addition: speed })],
    });
    const remove = actions.removeSpeedContribution(id);

    return {
        initialize,
        onTick(battle, host, self) {
            if ((battle.tick - self.state.born) % interval !== 0) {
                return battle;
            }

            const { energy } = host.get(battle)!.action.actions.get(charge)!.state;

            return update(battle, host, energy > 0 ? add : remove);
        },
    };
}
