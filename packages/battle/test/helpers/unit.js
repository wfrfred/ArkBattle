import { setOwnership } from "../../dist/core/unit/capability/classification/index.js";
import { Hooks } from "../../dist/core/hook.js";
import { add, initialize as initializeUnit, ref } from "../../dist/core/unit/index.js";

export function spawn(state, definition, position, initial = {}, hooks = Hooks.empty()) {
    return spawnWithDeployment(state, null, definition, position, initial, hooks);
}

export function spawnWithDeployment(state, deployment, definition, position, initial = {}, hooks = Hooks.empty()) {
    const created = initializeUnit(state, { definition, position, initial, hooks });
    const unit = deployment === null ? created.value : setOwnership(created.value, deployment);
    return { state: add(created.state, unit), ref: ref(unit) };
}
