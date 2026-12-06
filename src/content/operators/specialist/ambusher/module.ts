import type { State as BattleState } from "../../../../core/battle/index.js";
import { diff } from "../../../../core/common/collection/diff.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import {
    install,
    remove,
    setState,
    type Definition,
    type Effect,
} from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import {
    hasClassification,
    type Classification,
} from "../../../../core/unit/capability/classification/index.js";
import * as locomotion from "../../../../core/unit/capability/locomotion/index.js";
import { hasOccupancy, type Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { hasRange, type Range } from "../../../../core/unit/capability/range/index.js";
import { entered, update, type Unit } from "../../../../core/unit/index.js";
import { candidates } from "./targeting.js";

type Host = Unit & Classification & Occupancy & Range;

type Target = Unit & locomotion.Locomotion;

type Child = Ref<Effect<object, Target>>;

interface Aura {
    readonly targets: ReadonlyMap<Ref<Target>, Child>;
}

function createAura(scale: number): Definition<Aura, Host> {
    const slow: Definition<object, Target> = {
        id: "ambusher/module-slow",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                locomotion.setSpeedContribution({
                    id: `@effect/${self.id}/ambusher-slow`,
                    group: null,
                    value: [modifier({ finalScaler: scale })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                locomotion.removeSpeedContribution(`@effect/${self.id}/ambusher-slow`),
            ),
    };

    function refresh(battle: BattleState, self: Effect<Aura, Host>): BattleState {
        const host = self.ref.host.get(battle);
        if (host?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const identity = ref(self);
        const wanted = candidates(battle, host).filter(locomotion.hasLocomotion).map(ref);

        const previous = self.state.targets;
        let live: Map<Ref<Target>, Child> | undefined;

        for (const [target, child] of previous) {
            if (child.get(battle) === undefined) {
                live ??= new Map(previous);
                live.delete(target);
            }
        }

        if (live !== undefined) {
            battle = setState(battle, identity, { targets: live });
        }

        const { removed, added } = diff((live ?? previous).keys(), wanted);

        for (const target of removed) {
            const current = identity.get(battle);
            if (current?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const child = current.state.targets.get(target);
            if (child === undefined) {
                continue;
            }

            const targets = new Map(current.state.targets);
            targets.delete(target);
            battle = setState(battle, identity, { targets });
            battle = remove(battle, child);
        }

        for (const target of added) {
            const current = identity.get(battle);
            if (current?.lifecycle !== "ACTIVE") {
                return battle;
            }
            if (current.state.targets.has(target)) {
                continue;
            }

            const result = install(battle, target, slow, {
                source: self.ref.host,
                scopes: [identity],
                resistable: false,
                expiration: { type: "INFINITE" },
                enabled: true,
            });
            battle = result.state;

            if (result.value !== null) {
                const latest = identity.get(battle);
                if (latest?.lifecycle !== "ACTIVE") {
                    return remove(battle, result.value);
                }

                battle = setState(battle, identity, {
                    targets: new Map(latest.state.targets).set(target, result.value),
                });
            }
        }

        return battle;
    }

    return {
        id: "ambusher/module-aura",
        group: null,
        initialize: () => ({ targets: new Map() }),
        onEnable: refresh,
        onTick: refresh,
        onDisable(battle, self) {
            battle = setState(battle, ref(self), { targets: new Map() });

            for (const child of self.state.targets.values()) {
                battle = remove(battle, child);
            }

            return battle;
        },
    };
}

export function moduleHooks(scale: number | null): Hooks {
    if (scale === null) {
        return Hooks.empty();
    }

    const aura = createAura(scale);

    return Hooks.empty().set(entered, {
        id: "ambusher/module-aura",
        priority: 0,
        invoke(battle, self) {
            if (!hasClassification(self) || !hasOccupancy(self) || !hasRange(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);

            return {
                state: install(battle, host, aura, {
                    source: host,
                    scopes: [],
                    resistable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
                value: undefined,
            };
        },
    });
}
