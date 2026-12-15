import { createRef, type Identified, type Identity, type Ref } from "../../../common/ref.js";
import { assert, assertNonnegativeSafeInteger } from "../../../common/assert.js";
import type { State as BattleState } from "../../../battle/state.js";
import type { Unit } from "../../unit.js";
import { replace } from "../../operations.js";
import { ref } from "../../query.js";
import type { RemovingHook } from "../../hook.js";
import * as effects from "../../../effect/operations.js";
import { elementValues, type Elemental, type Type } from "./capability.js";
import type { Burst, End } from "./burst.js";
import { dispatch, recoveryStarted, recoveryEnded } from "./hook.js";
import { available, resolveBurstRecoverySpeed, resolveMaxEp } from "./query.js";

export interface Recovery extends Identified<{ readonly host: Ref<Unit & Elemental> }> {
    readonly ref: RecoveryRef;
    readonly type: Type;
    readonly durationTicks: number;
    readonly elapsedTicks: number;
    readonly trackedRoots: readonly Ref<Burst>[];
}

export type RecoveryRef = Ref<Recovery>;

function get(this: object, battle: BattleState): Recovery | undefined {
    const { host } = this as Identity<Recovery>;
    const recovery = host.get(battle)?.elemental.recovery;

    return recovery?.ref === this ? recovery : undefined;
}

export function start(
    battle: BattleState,
    host: Ref<Unit & Elemental>,
    durationTicks: number,
    root: Ref<Burst> | null,
): BattleState {
    const self = host.get(battle);
    if (self === undefined || !available(self)) {
        return battle;
    }

    const { lastBurstType, recovery } = self.elemental;
    assert(lastBurstType !== null, "recovery requires an accepted burst");
    const trackedRoots = recovery?.trackedRoots ?? [];
    const currentRoot = root?.get(battle);
    const next: Recovery = {
        ref: recovery?.ref ?? createRef<Recovery>({ host }, get),
        type: lastBurstType,
        durationTicks,
        elapsedTicks: 0,
        trackedRoots:
            root !== null && currentRoot !== undefined && currentRoot.lifecycle !== "ENDING"
                ? [...trackedRoots, root]
                : trackedRoots,
    };
    battle = replace(battle, [{ ...self, elemental: { ...self.elemental, recovery: next } }]);

    if (recovery === null) {
        battle = dispatch(battle, host, recoveryStarted, next);
    }

    const latestHost = host.get(battle);
    const pending = latestHost?.elemental.recovery;
    if (latestHost === undefined || !available(latestHost) || pending?.ref !== next.ref) {
        return battle;
    }

    battle = replace(battle, [
        {
            ...latestHost,
            elemental: { ...latestHost.elemental, ep: elementValues(0) },
        },
    ]);

    return pending.durationTicks === 0 ? complete(battle, host, pending) : battle;
}

export function advance(
    battle: BattleState,
    self: Unit & Elemental,
    recovery: Recovery,
): BattleState {
    const elapsedTicks = Math.min(
        recovery.durationTicks,
        recovery.elapsedTicks + resolveBurstRecoverySpeed(battle, self),
    );

    return refresh(battle, self, { ...recovery, elapsedTicks });
}

function refresh(battle: BattleState, self: Unit & Elemental, recovery: Recovery): BattleState {
    if (recovery.elapsedTicks >= recovery.durationTicks) {
        return complete(battle, ref(self), recovery);
    }

    const ep = elementValues(
        (resolveMaxEp(battle, self) * recovery.elapsedTicks) / recovery.durationTicks,
    );

    return replace(battle, [{ ...self, elemental: { ...self.elemental, ep, recovery } }]);
}

function complete(
    battle: BattleState,
    host: Ref<Unit & Elemental>,
    recovery: Recovery,
): BattleState {
    return end(battle, host, recovery, { type: "FINISHED" });
}

function end(
    battle: BattleState,
    host: Ref<Unit & Elemental>,
    recovery: Recovery,
    reason: End,
): BattleState {
    const self = host.get(battle);
    if (self === undefined || self.elemental.recovery?.ref !== recovery.ref) {
        return battle;
    }

    const ep =
        reason.type === "FINISHED" ? elementValues(resolveMaxEp(battle, self)) : self.elemental.ep;
    battle = replace(battle, [
        {
            ...self,
            elemental: { ...self.elemental, recovery: null, ep },
        },
    ]);

    return dispatch(battle, host, recoveryEnded, { recovery, end: reason });
}

export const removing: RemovingHook = {
    id: "@elemental/removing",
    priority: 1000,
    invoke(battle, departure) {
        // Registered only on Elemental hosts; the Unit is still registered while ENDING.
        const host = ref(departure.unit) as Ref<Unit & Elemental>;
        const recovery = host.get(battle)?.elemental.recovery;

        return {
            state:
                recovery === null || recovery === undefined
                    ? battle
                    : end(battle, host, recovery, { type: "CANCELLED", reason: departure.reason }),
            value: undefined,
        };
    },
};

export function reduceDuration(
    battle: BattleState,
    host: Ref<Unit & Elemental>,
    ticks: number,
): BattleState {
    assertNonnegativeSafeInteger(ticks, "elemental recovery duration reduction");
    const self = host.get(battle);
    if (self === undefined || !available(self) || self.elemental.recovery === null || ticks === 0) {
        return battle;
    }

    const recovery = self.elemental.recovery;

    for (const root of recovery.trackedRoots) {
        const burst = root.get(battle);
        if (burst === undefined || burst.lifecycle === "ENDING") {
            continue;
        }

        const expiration = burst.expiration;
        const remaining = Math.max(0, expiration.remaining - ticks);
        battle = effects.setExpiration(battle, root, { ...expiration, remaining });

        if (remaining === 0) {
            battle = effects.remove(battle, root, "EXPIRED");
        }

        if (recovery.ref.get(battle) === undefined) {
            return battle;
        }
    }

    const latestHost = host.get(battle);
    const latestRecovery = latestHost?.elemental.recovery;
    if (
        latestHost === undefined ||
        !available(latestHost) ||
        latestRecovery?.ref !== recovery.ref
    ) {
        return battle;
    }

    return refresh(battle, latestHost, {
        ...latestRecovery,
        trackedRoots: latestRecovery.trackedRoots.filter((root) => {
            const burst = root.get(battle);

            return burst !== undefined && burst.lifecycle !== "ENDING";
        }),
        durationTicks: Math.max(0, latestRecovery.durationTicks - ticks),
    });
}
