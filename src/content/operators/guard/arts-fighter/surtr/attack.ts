import { create as modifier } from "../../../../../core/common/modifier.js";
import {
    setAttackContribution,
    removeAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import {
    setForwardExtendContribution,
    removeForwardExtendContribution,
} from "../../../../../core/unit/capability/range/index.js";
import { compose } from "../../../../../core/unit/index.js";
import type { ScaledAttackTiming } from "../../../../common/actions/attack.js";
import { createAttack } from "../attack.js";

export const normalTiming: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 39,
    triggers: [{ type: "RELEASE", offsetTicks: 12 }],
    minScale: 0.1,
    maxScale: null,
};

export function createNormal() {
    return createAttack("normal-attack", normalTiming);
}

export function extension({
    id,
    attack,
    forward,
}: {
    id: string;
    attack: number;
    forward: number;
}) {
    return {
        bonus: compose(
            setAttackContribution({ id, group: null, value: [modifier({ multiplier: attack })] }),
            setForwardExtendContribution({
                id,
                group: null,
                value: [modifier({ addition: forward })],
            }),
        ),
        clear: compose(removeAttackContribution(id), removeForwardExtendContribution(id)),
    };
}
