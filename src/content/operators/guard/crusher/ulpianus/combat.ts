import { create as modifier } from "../../../../../core/common/modifier.js";
import { compose } from "../../../../../core/unit/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import type { ScaledAttackTiming } from "../../../../common/actions/attack.js";
import type { S2, S3 } from "./parameters.js";

export function timing(release: number): ScaledAttackTiming {
    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks: 75,
        minScale: 0.1,
        maxScale: 1,
        triggers: [{ type: "RELEASE", offsetTicks: release }],
    };
}

export function enhance({ id, attack, maxHp }: S2 | S3) {
    return compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: attack })],
        }),
        vitality.setMaxHpContribution({
            id,
            group: null,
            value: [modifier({ multiplier: maxHp })],
        }),
    );
}

export function clear(id: string) {
    return compose(offense.removeAttackContribution(id), vitality.removeMaxHpContribution(id));
}
