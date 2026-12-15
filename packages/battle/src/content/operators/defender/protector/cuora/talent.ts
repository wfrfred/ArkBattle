import { create as modifier } from "../../../../../core/common/modifier.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { optional } from "../../../../../core/unit/index.js";
import { initialChange } from "../../../common/card.js";

export function talent(amount: number) {
    if (amount === 0) {
        return null;
    }

    const defense = vitality.setContribution("defense", {
        id: "cuora/defense-specialization",
        group: null,
        value: [modifier({ multiplier: amount })],
    });

    return initialChange("cuora/defense", optional(vitality.hasVitality, defense));
}
