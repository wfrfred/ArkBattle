import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { Blocker } from "../../../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import type { Offense } from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange, type Range } from "../../../../../core/unit/capability/range/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    type PreparedAttackDefinition,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { meleeOutput } from "../../../../common/actions/melee.js";
import { melee, retainPrimary } from "../../../../common/targeting.js";
import { normalMeleeSlot, strikeTargets } from "../../../common/attack.js";

export interface Round {
    readonly primary: Ref<Unit & Vitality>;
}

type Host = Blocker & Sided & Occupancy & Offense & Range;

type Behavior = PreparedAttackDefinition<object, Round, Host>;

const normalTiming: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 39,
    triggers: [{ type: "RELEASE", offsetTicks: 11 }],
    minScale: 0.1,
    maxScale: null,
};

export function prepare(battle: BattleState, source: Unit & Host, timing: ScaledAttackTiming) {
    const targets = melee(battle, source, resolveRange(source), 1);
    const [primary] = targets;
    if (primary === undefined) {
        return { state: battle, value: null };
    }

    return {
        state: battle,
        value: { hitType: "PHYSICAL" as const, timing, targets, data: { primary } },
    };
}

export const requirePrimary: NonNullable<Behavior["onRelease"]> = (battle, _host, self, action) => {
    if (canReceiveHp(battle, self.state.round.data.primary)) {
        return battle;
    }
    if (self.state.clock.nextTrigger === 1) {
        battle = actions.clearCooldown(battle, action);
    }

    return actions.cancel(battle, ref(self), "NO_TARGET");
};

export const normal = {
    prepare: (battle, host) => prepare(battle, host.get(battle)!, normalTiming),
    onStart: faceTarget,
    onRelease: requirePrimary,
    output: meleeOutput("PHYSICAL"),
} satisfies Pick<Behavior, "prepare" | "onStart" | "onRelease" | "output">;

export function createNormal() {
    return createPrepared<object, Round, Host>({ ...normalMeleeSlot, ...normal });
}

export function doubleStrike(
    durationTicks: number,
    [first, second]: readonly [number, number],
    scale: number,
) {
    const timing: ScaledAttackTiming = {
        ...normalTiming,
        durationTicks,
        triggers: [
            { type: "RELEASE", offsetTicks: first },
            { type: "RELEASE", offsetTicks: second },
        ],
    };

    return {
        onStart: faceTarget,
        prepare: (battle, host) => prepare(battle, host.get(battle)!, timing),
        output: (battle, host, self) => strikeTargets(battle, host, self, scale),
    } satisfies Pick<Behavior, "prepare" | "onStart" | "output">;
}

export function reselect(count: number): NonNullable<Behavior["onRelease"]> {
    return (battle, host, self, action) => {
        const source = host.get(battle)!;
        const { round, clock } = self.state;
        const selected = melee(battle, source, resolveRange(source), count);
        const [first, ...others] = retainPrimary(battle, selected, round.data.primary);
        if (first === undefined) {
            if (clock.nextTrigger === 1) {
                battle = actions.clearCooldown(battle, action);
            }

            return actions.cancel(battle, ref(self), "NO_TARGET");
        }

        return actions.setExecutionState(battle, ref(self), {
            ...self.state,
            round: { ...round, targets: [first, ...others] },
        });
    };
}
