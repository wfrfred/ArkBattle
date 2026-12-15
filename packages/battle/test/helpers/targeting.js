import * as targeting from "../../dist/core/battle/targeting/index.js";
import * as units from "../../dist/core/unit/query.js";
import { topK } from "../../dist/core/common/collection/order.js";

export function selectDamage(geometry) {
    return (battle, source) => {
        const self = source.get(battle);
        const candidates = units.all(battle)
            .filter(targeting.damage(self)(battle))
            .filter(targeting.inRange(self.position, geometry));

        return {
            state: battle,
            value: topK(candidates, 1, targeting.distance(self.position)).map(units.ref),
        };
    };
}
