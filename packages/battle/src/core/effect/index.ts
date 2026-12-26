export {
    composeEffect,
    containsDefinition,
    type Definition,
    type StackDefinition,
    type CompositeDefinition,
} from "./definition.js";

export type { Group } from "./group.js";

export type {
    Effect,
    StackEffect,
    Id,
    Lifecycle,
    Initial,
    StackInitial,
    HostRef,
} from "./effect.js";

export {
    duration,
    type Expiration,
    type Duration,
    type Deadline,
    type Infinite,
} from "./expiration.js";

export { ref } from "./effect.js";

export { setStartedHook, removeStartedHook, type StartedHook } from "./hook.js";

export { get, all, forHost, componentsOf, hasStack, stacks } from "./query.js";

export {
    allowsAdmission,
    allowsEnable,
    resolveRate,
    type AdmissionContext,
    type EnableContext,
    type RateRule,
    type HostRules,
} from "./rules.js";

export {
    install,
    setState,
    setExpiration,
    decreaseStack,
    setGroupPriority,
    setEnabled,
    reconcile,
    setAdmissionRestriction,
    removeAdmissionRestriction,
    setEnableRestriction,
    removeEnableRestriction,
    setRateContribution,
    removeRateContribution,
    remove,
    removeMatching,
    clear,
    advance,
} from "./operations.js";
