import { ref, type Ref } from "../../../../core/common/ref.js";
import {
    install,
    remove,
    setState,
    type Definition,
    type Effect,
} from "../../../../core/effect/index.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import { entered, type Unit } from "../../../../core/unit/index.js";
import { Hooks } from "../../../../core/hook.js";

export function vitalityPassive<S extends object>(
    id: string,
    definition: Definition<S, Unit & vitality.Vitality>,
): Hooks {
    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, self) {
            if (vitality.hasVitality(self)) {
                const host = ref(self);
                battle = install(battle, host, definition, {
                    source: host,
                    scopes: [],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}

export interface BelowHpState<H extends Unit & vitality.Vitality> {
    readonly child: Ref<Effect<object, H>> | null;
}

export type BelowHpEffect<H extends Unit & vitality.Vitality> = Effect<BelowHpState<H>, H>;

export type BelowHpDefinition<H extends Unit & vitality.Vitality> = Definition<BelowHpState<H>, H>;

export function belowHp<H extends Unit & vitality.Vitality>(
    threshold: number,
    child: Definition<object, H>,
): BelowHpDefinition<H> {
    return {
        id: `soloblade/threshold/${child.id}`,
        group: null,
        initialize: () => ({ child: null }),
        onDisable(battle, self) {
            battle = setState(battle, ref(self), { child: null });

            return self.state.child === null ? battle : remove(battle, self.state.child);
        },
        onTick(battle, self) {
            const host = self.ref.host.get(battle);
            if (host?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const reference = ref(self);
            const previous = self.state.child;
            const shouldApply = vitality.hpRatio(host) < threshold;

            if (shouldApply && previous?.get(battle) === undefined) {
                const installed = install(battle, self.ref.host, child, {
                    source: self.source,
                    scopes: [reference],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                });
                const current = reference.get(installed.state);

                return current?.lifecycle === "ACTIVE"
                    ? setState(installed.state, reference, { child: installed.value })
                    : installed.state;
            }
            if (!shouldApply && previous !== null) {
                battle = setState(battle, reference, { child: null });

                return remove(battle, previous);
            }

            return battle;
        },
    };
}
