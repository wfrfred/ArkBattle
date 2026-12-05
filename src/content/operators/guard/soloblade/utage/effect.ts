import { ref, type Ref } from "../../../../../core/common/ref.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import {
    install,
    remove,
    setState,
    type Definition,
    type Effect,
} from "../../../../../core/effect/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/unit.js";
import type { Parameters } from "./parameters.js";

interface State<H extends Unit> {
    readonly nextCheck: number;
    readonly child: Ref<Effect<object, H>> | null;
}

export function belowHp<H extends Unit & vitality.Vitality>(
    threshold: number,
    child: Definition<object, H>,
): Definition<State<H>, H> {
    const checkInterval = secondsToTicks(0.1);

    return {
        id: `utage/threshold/${child.id}`,
        group: null,
        initialize: (battle) => ({ nextCheck: battle.tick + checkInterval, child: null }),
        onEnable: (battle, self) =>
            setState(battle, ref(self), { ...self.state, nextCheck: battle.tick + checkInterval }),
        onDisable(battle, self) {
            battle = setState(battle, ref(self), { ...self.state, child: null });

            return self.state.child === null ? battle : remove(battle, self.state.child);
        },
        onTick(battle, self) {
            if (battle.tick < self.state.nextCheck) {
                return battle;
            }

            const host = self.ref.host.get(battle);
            if (host?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const reference = ref(self);
            const previous = self.state.child;
            const shouldApply = vitality.hpRatio(host) < threshold;
            battle = setState(battle, reference, {
                ...self.state,
                nextCheck: battle.tick + checkInterval,
            });

            if (shouldApply && previous?.get(battle) === undefined) {
                const installed = install(battle, self.ref.host, child, {
                    source: self.source,
                    scopes: [reference],
                    resistable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                });
                const current = reference.get(installed.state);

                return current?.lifecycle === "ACTIVE"
                    ? setState(installed.state, reference, {
                          ...current.state,
                          child: installed.value,
                      })
                    : installed.state;
            }
            if (!shouldApply && previous !== null) {
                battle = setState(battle, reference, {
                    ...reference.get(battle)!.state,
                    child: null,
                });

                return remove(battle, previous);
            }

            return battle;
        },
    };
}

export function coldBlood(
    parameters: NonNullable<Parameters["coldBlood"]>,
): Definition<object, Unit & vitality.Vitality & offense.Offense> {
    const id = "utage/cold-blood";

    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const key = `@effect/${self.id}/${id}`;

            return update(
                battle,
                self.ref.host,
                compose(
                    offense.setAttackContribution({
                        id: key,
                        group: null,
                        value: [modifier({ multiplier: parameters.attack })],
                    }),
                    vitality.setContribution("defense", {
                        id: key,
                        group: null,
                        value: [modifier({ multiplier: parameters.defense })],
                    }),
                ),
            );
        },
        onDisable(battle, self) {
            const key = `@effect/${self.id}/${id}`;

            return update(
                battle,
                self.ref.host,
                compose(
                    offense.removeAttackContribution(key),
                    vitality.removeContribution("defense", key),
                ),
            );
        },
    };
}
