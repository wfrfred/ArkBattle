import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { ref } from "../../../../../core/unit/index.js";
import {
    castTargets,
    createNormal as createHammerAttack,
    splash,
    strike,
    timing,
    type Trait,
} from "../attack.js";
import { highlands, propagate } from "./highland.js";
import { furyDamage } from "./talent.js";
import type { Parameters } from "./parameters.js";
import type { Zima } from "./unit.js";

export type HighlandTrigger = (battle: BattleState, host: Ref<Zima>, count: number) => BattleState;

export function createNormal(
    id: string,
    release: number,
    trait: Trait,
    fury: Parameters["fury"],
    count: (source: Zima) => number,
    onHighlands?: HighlandTrigger,
) {
    const clock = timing(release, 54);
    if (fury === null) {
        return createHammerAttack<Zima>(clock, splash(trait, 1), id);
    }

    return createHammerAttack<Zima>(
        clock,
        (battle, host, self) => {
            const round = self.state.round;
            const primary = round.targets[0];
            const center = primary.get(battle)!.position;
            const targets = castTargets(battle, host.get(battle)!, primary, center, trait.radius);
            const execution = ref(self);
            battle = actions.setExecutionState(battle, execution, {
                ...self.state,
                round: { ...round, targets: [primary, ...targets.slice(1)] },
            });
            const tiles = highlands(battle, center, trait.radius);
            battle = propagate(battle, host, tiles, {
                trait,
                fury,
                scale: 1,
                bindTicks: null,
                layers: 0,
                count,
            });

            if (
                onHighlands !== undefined &&
                tiles.length > 0 &&
                execution.get(battle)?.lifecycle === "ACTIVE"
            ) {
                battle = onHighlands(battle, host, tiles.length);
            }

            return strike(battle, host, execution, round, {
                trait,
                primary,
                targets,
                scale: 1,
                dealSplash: furyDamage(host, self.id, fury.damageScale),
            });
        },
        id,
    );
}
