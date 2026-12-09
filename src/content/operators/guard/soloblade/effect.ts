import { ref, type Ref } from "../../../../core/common/ref.js";
import {
    install,
    remove,
    setState,
    type Definition,
    type Effect,
} from "../../../../core/effect/index.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../core/unit/unit.js";

interface State<H extends Unit> {
    readonly child: Ref<Effect<object, H>> | null;
}

export function belowHp<H extends Unit & vitality.Vitality>(
    threshold: number,
    child: Definition<object, H>,
): Definition<State<H>, H> {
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
