import type { Ref } from "../../common/ref.js";
import type { State as BattleState } from "../state.js";
import type { Unit } from "../../unit/unit.js";
import type { Card } from "./deck/card/card.js";

export function cardForUnit(battle: BattleState, reference: Ref<Unit>): Ref<Card> | null {
    for (const deployment of battle.deployments.values()) {
        const record = deployment.history.find(({ unit }) => unit === reference);
        if (record !== undefined) {
            return record.card;
        }
    }

    return null;
}
