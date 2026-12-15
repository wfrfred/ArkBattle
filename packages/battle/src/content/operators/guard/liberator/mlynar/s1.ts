import { create as modifier } from "../../../../../core/common/modifier.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { update } from "../../../../../core/unit/index.js";
import { create, faceTarget } from "../../../../common/actions/attack.js";
import { melee } from "../../../../common/targeting.js";
import { strikeTargets } from "../../../common/attack.js";
import { clearCharge } from "../trait.js";
import { mode } from "./mode.js";
import type { Parameters } from "./parameters.js";
import type { Mlynar } from "./unit.js";

export function createS1(
    charge: Parameters["charge"],
    skill: Extract<Parameters["skill"], { type: "S1" }>,
) {
    const id = "mlynar/s1";
    const attack = create<Mlynar>({
        id,
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        hitType: "PHYSICAL",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 36,
            minScale: 0.1,
            maxScale: null,
            triggers: [{ type: "RELEASE", offsetTicks: 16 }],
        },
        select(battle, host) {
            const self = host.get(battle)!;

            return { state: battle, value: melee(battle, self, resolveRange(self), 1) };
        },
        onStart: faceTarget,
        output: (battle, host, self) => strikeTargets(battle, host, self, skill.scale),
    });
    const defense = vitality.setContribution("defense", {
        id,
        group: null,
        value: [modifier({ multiplier: skill.defense })],
    });
    const definition = mode(charge, skill, id, {
        onStart: (battle, host) => update(battle, host, defense),
        onEnd(battle, host, _self, skillRef) {
            battle = clearCharge(battle, skillRef);

            return update(battle, host, vitality.removeContribution("defense", id));
        },
    });

    return { attack, definition };
}
