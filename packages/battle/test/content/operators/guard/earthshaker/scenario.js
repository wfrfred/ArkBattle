import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator } from "../../../../helpers/scenario.js";
import { resolve } from "../../../../../dist/content/operators/guard/earthshaker/pepe/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/earthshaker/pepe/unit.js";

export const base = { elite: 2, level: 90, potential: 1, skillIndex: 0, skillLevel: 10, trust: 100, module: null };
export const x = { id: "uniequip_002_pepe", level: 3 };
export const hp = (state, ref) => ref.get(state).vitality.health.hp;
export const released = state => state.events.some(event => event.type === "ACTION_RELEASED");

export function pepe(config = {}, options = {}) {
    const parameters = resolve({ ...base, ...config }, tables);
    return { ...placeOperator(battle([], options), create(parameters), [2, 1]), parameters };
}
