import { Hooks } from "../../dist/core/hook.js";
import { add, initialize as initializeUnit, ref } from "../../dist/core/unit/index.js";

export function spawn(state, definition, position, initial = {}, hooks = Hooks.empty()) {
    const created = initializeUnit(state, { definition, position, initial, hooks });
    return { state: add(created.state, created.value), ref: ref(created.value) };
}
