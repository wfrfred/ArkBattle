import { Hooks } from "../../dist/core/hook.js";
import { dp, standardDeployment } from "../../dist/core/battle/deployment/deck/card/index.js";

export function createCardDefinition({
    cost = 0, redeployTicks = 0, slots = 0,
    consumption = 1, stock = 1, stockLimit = 1, activeLimit = 1,
    policy = "UNIQUE", increase = true,
    deploymentRestrictions = [], selectionRestrictions = [], hooks = Hooks.empty(),
    initialize = battle => ({ state: battle, value: {} }),
    ...rest
} = {}) {
    return {
        policy,
        dp: { parameters: dp.create({ cost, step: 0.5, maxMultiplier: 2 }), ...(policy === "UNIQUE" ? { increase } : {}) },
        slot: slots,
        supply: {
            consumption, stock, stockLimit, activeLimit, cooldown: redeployTicks,
        },
        selectionRestrictions,
        deployment: standardDeployment,
        deploymentRestrictions,
        hooks, initialize, ...rest,
    };
}
