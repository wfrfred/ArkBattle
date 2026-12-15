import { receivingEffect } from "../../../../../core/effects/damage-receiving.js";
import { filterTag } from "../../../../../core/unit/capability/classification/index.js";
import { entryAura } from "../../../../common/aura.js";
import { recipient } from "../trait.js";

const sarkaz = filterTag("sarkaz");

export function echo(ratio: number) {
    const reduction = receivingEffect(
        "civilight-eterna/echo",
        null,
        () => ({}),
        0,
        (battle, _self, context, pending) => {
            const attacker = context.request.source?.get(battle);
            if (!attacker || !sarkaz(attacker) || pending.type !== "NORMAL") {
                return { state: battle, value: pending };
            }

            return { state: battle, value: { ...pending, amount: pending.amount * (1 - ratio) } };
        },
    );

    return entryAura("civilight-eterna/sarkaz", reduction, recipient);
}
