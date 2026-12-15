import type { State } from "../../../../core/battle/index.js";
import * as rng from "../../../../core/battle/rng.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import type { Ref } from "../../../../core/common/ref.js";
import { topK } from "../../../../core/common/collection/order.js";
import { roundToEven } from "../../../../core/common/math.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import {
    resolveAttackPeriod,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { resolveRange, type Range } from "../../../../core/unit/capability/range/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { create, faceTarget, roundHit, type AttackTiming } from "../../../common/actions/attack.js";
import { hatred } from "../../../common/targeting.js";

type Caster = Unit & Sided & Occupancy & Range;

export function candidates(battle: State, source: Caster) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(source.position, resolveRange(source)));
}

export function selectTarget(battle: State, source: Caster) {
    return topK(candidates(battle, source), 1, hatred(battle)).map(ref);
}

function waitTicks(seconds: number) {
    return Math.max(1, roundToEven(seconds * TICKS_PER_SECOND));
}

export function windup(source: Unit & ActionCapability, seconds: number) {
    const period = Math.max(1, roundToEven(resolveAttackPeriod(source)));

    return { period, release: Math.min(period, waitTicks(seconds)) };
}

interface Volley<H extends Caster & ActionCapability> {
    readonly id: string;
    readonly delaySeconds: number;
    readonly intervalSeconds: number;
    readonly shots: number;
    readonly launch: (
        battle: State,
        host: Ref<H>,
        target: Ref<Unit & Vitality>,
        hit: AttackHit,
    ) => State;
}

export function createRandomVolley<H extends Caster & ActionCapability>(config: Volley<H>) {
    if (!Number.isSafeInteger(config.shots) || config.shots < 2) {
        throw new RangeError("a random volley requires at least two shots");
    }

    const spacing = waitTicks(config.intervalSeconds);

    return create<H>({
        id: config.id,
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        hitType: "ARTS",
        onStart: faceTarget,
        select: (battle, host) => ({
            state: battle,
            value: selectTarget(battle, host.get(battle)!),
        }),
        timing(battle, host): AttackTiming {
            const { period, release } = windup(host.get(battle)!, config.delaySeconds);
            const shot = (index: number) => ({
                type: "OUTPUT" as const,
                offsetTicks: release + index * spacing,
            });

            return {
                type: "FIXED",
                durationTicks: Math.max(period, shot(config.shots - 1).offsetTicks),
                triggers: [
                    { type: "RELEASE", offsetTicks: release },
                    shot(1),
                    ...Array.from({ length: config.shots - 2 }, (_, index) => shot(index + 2)),
                ],
            };
        },
        output(battle, host, self) {
            const selected = rng.sample(battle, candidates(battle, host.get(battle)!), 1);
            const target = selected.value[0];

            return target === undefined
                ? selected.state
                : config.launch(selected.state, host, ref(target), roundHit(self.state.round));
        },
    });
}
