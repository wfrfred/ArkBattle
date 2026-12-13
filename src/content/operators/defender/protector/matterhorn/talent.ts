import { create as modifier } from "../../../../../core/common/modifier.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { optional } from "../../../../../core/unit/index.js";
import { initialChange } from "../../../common/card.js";

export function talent(amount: number) {
    if (amount === 0) {
        return null;
    }

    const id = "matterhorn/snowfield-guardian";
    const resistance = vitality.setContribution("resistance", {
        id,
        group: null,
        value: [modifier({ addition: amount })],
    });

    return initialChange(id, optional(vitality.hasVitality, resistance));
}
