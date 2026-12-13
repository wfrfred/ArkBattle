import { resolve } from "../../../../../dist/content/operators/guard/liberator/mlynar/parameters.js";
import * as mlynar from "../../../../../dist/content/operators/guard/liberator/mlynar/unit.js";
import { tables } from "../../../../helpers/tables.js";
import { deployOperator, advanceUntil, chargeAndRequest } from "../../../../helpers/scenario.js";

export function deploy(skillIndex, module = { id: "uniequip_002_mlynar", level: 1 }) {
    const p = resolve({ elite: 2, level: 90, potential: 1, trust: 100, skillIndex, skillLevel: 10, module }, tables);
    return { ...deployOperator(mlynar, p, [1, 1]), base: p.attributes.attack };
}

export function activate(state, host) {
    const started = chargeAndRequest(state, host, 60);
    return advanceUntil(started, battle => host.get(battle).skill.activation !== null, 14);
}
