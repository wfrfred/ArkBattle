import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { forHost } from "../../../../core/effect/index.js";
import { all, ref } from "../../../../core/unit/index.js";
import type { AttackDefinition } from "../../../common/actions/attack.js";
import { hatred } from "../../../common/targeting.js";
import { selectBlocker } from "../../common/targeting.js";
import { disarmed } from "../../mechanics/disarmed.js";
import type { PathfinderMessenger } from "./unit.js";

export function select(radius: number): AttackDefinition<PathfinderMessenger>["select"] {
    return (battle, host) => {
        const source = host.get(battle)!;
        if (source.blockable.relation !== null) {
            return { state: battle, value: selectBlocker(battle, source) };
        }

        const candidates = all(battle)
            .filter(targeting.damage(source)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND"]))
            .filter(
                targeting.inRange(source.position, [{ type: "CIRCLE", offset: [0, 0], radius }]),
            );
        const ordered = topK(candidates, 128, hatred(battle));
        const target =
            ordered.find(
                (unit) =>
                    !forHost(battle, ref(unit)).some(
                        (effect) =>
                            effect.definition.id === disarmed.id && effect.lifecycle !== "ENDING",
                    ),
            ) ?? ordered[0];

        return { state: battle, value: target === undefined ? [] : [ref(target)] };
    };
}
