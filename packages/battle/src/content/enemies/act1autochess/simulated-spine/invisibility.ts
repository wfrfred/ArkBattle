import { reconcile, type Definition } from "../../../../core/effect/index.js";
import { hasEffectiveEffect } from "../../../../core/effects/abnormal/rules.js";
import { invisible } from "../../../../core/effects/visibility.js";
import type { Unit } from "../../../../core/unit/index.js";
import { createInvisibility } from "../../mechanics/invisibility.js";

export const combat: Definition<object, Unit> = {
    id: "simulated-spine/combat",
    group: null,
    initialize: () => ({}),
    onEnd: (battle, self) => reconcile(battle, self.ref.host),
};

// 解阻时本次接战可能仍在执行。普通远射没有这个限制。
export const invisibility = createInvisibility(0, {
    ...invisible,
    canEnable: (battle, self) => !hasEffectiveEffect(battle, self.ref.host, combat),
}).hooks;
