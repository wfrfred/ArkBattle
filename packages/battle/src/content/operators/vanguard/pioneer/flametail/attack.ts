import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    roundHit,
    type SingleScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { melee } from "../../../../common/targeting.js";
import { attachCounterStrike, counterReady, strike } from "./counter.js";
import type { Parameters } from "./parameters.js";
import type { Flametail } from "./unit.js";

export interface Round {
    readonly counterScale: number | null;
}

export function createAttack(
    id: string,
    durationTicks: number,
    releaseTicks: number,
    counter: Parameters["counter"],
) {
    const timing: SingleScaledAttackTiming = {
        type: "SCALED",
        beginTicks: 0,
        durationTicks,
        triggers: [{ type: "RELEASE", offsetTicks: releaseTicks }],
        minScale: 0.1,
        maxScale: 1,
    };

    const counterScale =
        counter === null
            ? () => null
            : (battle: BattleState, host: Ref<Flametail>) =>
                  counterReady(battle, host) === undefined ? null : counter.damageScale;
    const counterCapacity = counter?.multiTarget
        ? (source: Flametail) =>
              Math.max(1, blocker.resolveCapacity(source.definition.blocker, source.blocker))
        : () => 1;

    return createPrepared<object, Round, Flametail>({
        id,
        normalAttack: true,
        applyWay: "MELEE",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const scale = counterScale(battle, host);
            const count = scale === null ? 1 : counterCapacity(source);

            return {
                state: battle,
                value: {
                    variant: scale === null ? "ATTACK" : "COUNTER",
                    timing,
                    targets: melee(battle, source, resolveRange(source), count),
                    data: { counterScale: scale },
                    hitType: "PHYSICAL",
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const execution = ref(self);
            const { counterScale } = self.state.round.data;
            const scale = counterScale ?? 1;
            let consumeReady = counterScale !== null;

            for (const target of self.state.round.targets) {
                if (
                    execution.get(battle)?.lifecycle !== "ACTIVE" ||
                    host.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                if (counterScale !== null) {
                    const installed = attachCounterStrike(
                        battle,
                        host,
                        target,
                        scale,
                        consumeReady,
                    );
                    battle = installed.state;
                    consumeReady = consumeReady && installed.value === null;
                }

                if (
                    execution.get(battle)?.lifecycle !== "ACTIVE" ||
                    host.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                battle = strike(battle, host, target, roundHit(self.state.round), scale);
            }

            return battle;
        },
    });
}

export function createNormal(counter: Parameters["counter"]) {
    return createAttack("normal-attack", 38, 18, counter);
}
