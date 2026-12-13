import type { Result, State as BattleState } from "../../../../core/battle/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import {
    type PreparedAttackDefinition,
    type Prepared,
    type SingleAttackTiming,
    faceTarget,
} from "../../../common/actions/attack.js";
import type { Operator } from "../../common/unit.js";
import { launcher, type Chain, type Attachment } from "./projectile.js";
import { normalTargets, type Target } from "./targeting.js";

export interface HealingChain {
    readonly projectileId: string;
    readonly chain: Chain;
    readonly healingScale: number;
    readonly attach: Attachment;
}

export function output<P extends object, E extends object, H extends Operator>(
    config: HealingChain,
): PreparedAttackDefinition<P, E, H>["output"] {
    const launch = launcher(config.projectileId, config.chain, config.healingScale, config.attach);

    return (battle, host, execution) =>
        launch(battle, host, execution.state.round.targets[0]).state;
}

export function behavior<E extends object, H extends Operator>(
    config: HealingChain,
    timing: SingleAttackTiming,
    select: (battle: BattleState, source: H) => readonly Ref<Target>[] = normalTargets,
): Pick<PreparedAttackDefinition<object, E, H, Target>, "onStart" | "output"> & {
    readonly prepare: (
        battle: BattleState,
        host: Ref<Unit & ActionCapability & H>,
    ) => Result<Prepared<object, Target>>;
} {
    return {
        prepare: (battle, host) => ({
            state: battle,
            value: {
                hitType: null,
                targets: select(battle, host.get(battle)!),
                timing,
                data: {},
            },
        }),
        onStart: faceTarget,
        output: output<object, E, H>(config),
    };
}
