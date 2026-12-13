import type { State as BattleState } from "../../../core/battle/index.js";
import type { Ref } from "../../../core/common/ref.js";
import * as timer from "../../../core/common/timer.js";
import * as effects from "../../../core/effect/index.js";
import { camouflage } from "../../../core/effects/visibility.js";
import { available } from "../../../core/lifetime/index.js";
import { blocker } from "../../../core/unit/capability/blocking/index.js";
import type { Targetable } from "../../../core/unit/capability/targetable/capability.js";
import type { Unit } from "../../../core/unit/index.js";

export interface State {
    readonly check: timer.PeriodicTimer;
    readonly child: Ref<effects.Effect> | null;
}

type Parent<S extends State> = effects.Effect<S, Unit & Targetable>;

export function onTick<S extends State>(battle: BattleState, self: Parent<S>): BattleState {
    const parent = effects.ref(self);
    const { timer: check, triggered } = timer.advance(self.state.check, 1);
    if (!triggered) {
        return effects.setState(battle, parent, { ...self.state, check });
    }

    const host = self.ref.host.get(battle)!;
    const { child } = self.state;
    const blocking = blocker.hasBlocker(host) && host.blocker.relations.length > 0;
    const state = {
        ...self.state,
        check,
        child: !blocking && child !== null && available(battle, child) ? child : null,
    };
    battle = effects.setState(battle, parent, state);

    if (blocking) {
        return child === null ? battle : effects.remove(battle, child, "BLOCKING");
    }
    if (state.child !== null) {
        return battle;
    }

    const installed = effects.install(battle, self.ref.host, camouflage, {
        source: self.source,
        scopes: [parent],
        expiration: { type: "INFINITE" },
        resistable: false,
        durable: false,
        enabled: true,
    });
    battle = installed.state;
    const incoming = installed.value;
    if (incoming === null || !available(battle, incoming)) {
        return battle;
    }

    const current = parent.get(battle);
    if (current?.lifecycle !== "ACTIVE" || current.state !== state) {
        return effects.remove(battle, incoming, "CONDITION_ENDED");
    }

    return effects.setState(battle, parent, { ...state, child: incoming });
}

export function onDisable<S extends State>(battle: BattleState, self: Parent<S>): BattleState {
    const { child } = self.state;
    // A synchronous re-enable must invalidate even an installation still in progress.
    battle = effects.setState(battle, effects.ref(self), { ...self.state, child: null });

    return child === null ? battle : effects.remove(battle, child, "CONDITION_ENDED");
}
