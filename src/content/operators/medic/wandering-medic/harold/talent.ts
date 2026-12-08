import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as ep from "../../../../../core/battle/resource/ep/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { diff } from "../../../../../core/common/collection/diff.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import {
    install,
    remove,
    setState,
    type Definition,
    type Effect,
} from "../../../../../core/effect/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../core/hook.js";
import {
    hasSide,
    side,
    type Sided,
} from "../../../../../core/unit/capability/classification/index.js";
import {
    hasElemental,
    resolveDamageRatio,
    type Elemental,
} from "../../../../../core/unit/capability/elemental/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/capability.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import {
    all,
    entered,
    setHook,
    removeHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import {
    hasOccupancy,
    type Occupancy,
} from "../../../../../core/unit/capability/occupancy/index.js";
import { hasRange, type Range } from "../../../../../core/unit/capability/range/index.js";
import { living, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";

type Host = Unit & Sided & Occupancy & Range;

type Recipient = Unit & Elemental & Vitality;

interface State {
    readonly children: ReadonlyMap<Ref<Recipient>, Ref<Effect>>;
}

function protection(ratio: number): Definition<object, Recipient> {
    const id = "harold/field-protection";

    return {
        id,
        group: { id, type: "DEFAULT", priority: ratio },
        initialize: () => ({}),
        onInstall(battle, self) {
            const reference = ref(self);

            return update(
                battle,
                self.ref.host,
                setHook(ep.receiving, {
                    id: `@effect/${self.id}/${id}`,
                    priority: 0,
                    invoke(state, { request }, pending) {
                        const target = request.target.get(state);
                        if (
                            reference.get(state)?.lifecycle !== "ACTIVE" ||
                            pending.type !== "NORMAL" ||
                            target === undefined ||
                            resolveDamageRatio(state, target) <= 0.5
                        ) {
                            return { state, value: pending };
                        }

                        return {
                            state,
                            value: { ...pending, amount: pending.amount * (1 - ratio) },
                        };
                    },
                }),
            );
        },
        onEnd: (battle, self) =>
            update(battle, self.ref.host, removeHook(ep.receiving, `@effect/${self.id}/${id}`)),
    };
}

function field(ratio: number): Definition<State, Host> {
    const child = protection(ratio);

    function refresh(battle: BattleState, self: Effect<State, Host>) {
        const source = self.ref.host.get(battle);
        if (source?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const eligible = all(battle)
            .filter(side(source.side.value))
            .filter(hasElemental)
            .filter(living)
            .filter(isPresent)
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(allowsRestrictions(battle, source))
            .filter(
                targeting.inRange(
                    source.position,
                    fromTiles(source.range.tiles, source.occupancy.direction),
                ),
            );
        const wanted = isPresent(source) ? eligible.map(ref).toArray() : [];
        const reference = ref(self);
        const children = new Map(
            [...self.state.children].filter(([, effect]) => effect.get(battle) !== undefined),
        );
        if (children.size !== self.state.children.size) {
            battle = setState(battle, reference, { children: new Map(children) });
        }

        const { removed, added } = diff(children.keys(), wanted);

        for (const target of removed) {
            const effect = children.get(target)!;
            children.delete(target);
            battle = setState(battle, reference, { children: new Map(children) });
            battle = remove(battle, effect);

            if (reference.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }
        }
        for (const target of added) {
            const unit = target.get(battle);
            if (unit === undefined || !living(unit)) {
                continue;
            }

            const result = install(battle, target, child, {
                source: self.ref.host,
                scopes: [reference],
                enabled: true,
                resistable: false,
                expiration: { type: "INFINITE" },
            });
            battle = result.state;

            if (reference.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }
            if (result.value !== null) {
                children.set(target, result.value);
                battle = setState(battle, reference, { children: new Map(children) });
            }
        }

        return battle;
    }

    return {
        id: "harold/field",
        group: null,
        initialize: () => ({ children: new Map() }),
        onEnable: refresh,
        onTick: refresh,
        onDisable(battle, self) {
            battle = setState(battle, ref(self), { children: new Map() });

            for (const effect of self.state.children.values()) {
                battle = remove(battle, effect);
            }

            return battle;
        },
    };
}

export function createHooks(ratio: number) {
    if (ratio === 0) {
        return Hooks.empty();
    }

    const aura = field(ratio);

    return Hooks.empty().set(entered, {
        id: aura.id,
        priority: 0,
        invoke(battle, self) {
            if (!hasSide(self) || !hasRange(self) || !hasOccupancy(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);

            return {
                state: install(battle, host, aura, {
                    source: host,
                    scopes: [],
                    enabled: true,
                    resistable: false,
                    expiration: { type: "INFINITE" },
                }).state,
                value: undefined,
            };
        },
    });
}
