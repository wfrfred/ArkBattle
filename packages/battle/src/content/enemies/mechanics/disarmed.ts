import { composeEffect, type Definition } from "../../../core/effect/index.js";
import { disarm, silence } from "../../../core/effects/abnormal/index.js";
import type { Unit } from "../../../core/unit/index.js";

const mark: Definition<object, Unit> = {
    id: "disarmed",
    group: { type: "DEFAULT", id: "disarmed", priority: 0 },
    initialize: () => ({}),
};

export const disarmed = composeEffect(mark, [disarm, silence]);
