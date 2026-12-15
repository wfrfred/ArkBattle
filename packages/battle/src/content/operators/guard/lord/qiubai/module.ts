import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import {
    forHost,
    get,
    install,
    setEnabled,
    setState,
    remove,
    type Effect,
    type Definition,
} from "../../../../../core/effect/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    areHostile,
    hasSide,
    type Sided,
} from "../../../../../core/unit/capability/classification/index.js";
import {
    hasOccupancy,
    type Occupancy,
} from "../../../../../core/unit/capability/occupancy/index.js";
import { hasRange, type Range } from "../../../../../core/unit/capability/range/index.js";
import * as units from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";
import type { Parameters } from "./parameters.js";

type SpeedThreshold = NonNullable<Parameters["contactSpeed"]>;

type ContactHost = units.Unit & actions.ActionCapability & Occupancy & Range & Sided;

interface ContactState {
    readonly count: number;
    readonly aura: Ref<Effect> | null;
}

function updateCount(
    battle: BattleState,
    self: Effect<ContactState, ContactHost>,
    parameters: SpeedThreshold,
    count: number,
) {
    if (count === self.state.count) {
        return battle;
    }

    battle = setState(battle, ref(self), { ...self.state, count });
    const accelerated = count >= parameters.count;
    const wasAccelerated = self.state.count >= parameters.count;
    if (accelerated === wasAccelerated) {
        return battle;
    }

    const id = `@effect/${self.id}/speed`;

    return units.update(
        battle,
        self.ref.host,
        accelerated
            ? actions.setSpeedContribution({
                  id,
                  group: null,
                  value: [modifier({ addition: parameters.speed })],
              })
            : actions.removeSpeedContribution(id),
    );
}

function contactTalent(parameters: SpeedThreshold): Definition<ContactState, ContactHost> {
    return {
        id: "qiubai/module-speed",
        group: null,
        initialize: () => ({ count: 0, aura: null }),
        onEnable(battle, self) {
            const parent = ref(self);

            const change = (delta: number) => (battle: BattleState) => {
                const current = parent.get(battle);

                return current?.lifecycle === "ACTIVE"
                    ? updateCount(battle, current, parameters, current.state.count + delta)
                    : battle;
            };

            const field = contactAura(
                "qiubai/speed-aura",
                {
                    id: "qiubai/speed-contact",
                    group: null,
                    initialize: () => ({}),
                    onEnable: change(1),
                    onDisable: change(-1),
                },
                (battle, source: ContactHost) =>
                    units
                        .all(battle)
                        .filter(
                            targeting.inRange(
                                source.position,
                                fromTiles(source.range.tiles, source.occupancy.direction),
                            ),
                        ),
                (_battle, source, target): target is units.Unit =>
                    hasSide(target) &&
                    areHostile(source, target) &&
                    targeting.inCategories(["DEFAULT"])(target) &&
                    targeting.inLayers(["GROUND", "AIR"])(target),
            );
            const installed = install(battle, self.ref.host, field, {
                source: self.ref.host,
                scopes: [parent],
                expiration: { type: "INFINITE" },
                enabled: true,
                durable: false,
                resistable: false,
            });
            const current = parent.get(installed.state);

            return current?.lifecycle === "ACTIVE"
                ? setState(installed.state, parent, { ...current.state, aura: installed.value })
                : installed.state;
        },
        onDisable(battle, self) {
            battle = updateCount(battle, self, parameters, 0);

            return self.state.aura === null ? battle : remove(battle, self.state.aura);
        },
    };
}

export type RefreshContacts = (battle: BattleState, host: Ref<units.Unit>) => BattleState;

export function contactSpeed(parameters: SpeedThreshold | null) {
    if (parameters === null) {
        return { hooks: Hooks.empty(), refresh: (battle: BattleState) => battle };
    }

    const definition = contactTalent(parameters);
    const hooks = Hooks.empty().set(units.entered, {
        id: definition.id,
        priority: 0,
        invoke(battle, unit) {
            if (
                !actions.hasAction(unit) ||
                !hasOccupancy(unit) ||
                !hasRange(unit) ||
                !hasSide(unit)
            ) {
                return { state: battle, value: undefined };
            }

            const host = ref(unit);

            return {
                state: install(battle, host, definition, {
                    source: host,
                    scopes: [],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
                value: undefined,
            };
        },
    });

    const refresh: RefreshContacts = (battle, host) => {
        const current = forHost(battle, host).find(
            (effect) => effect.definition === definition && effect.lifecycle === "ACTIVE",
        );
        if (current === undefined) {
            return battle;
        }

        const { aura } = get(battle, ref(current), definition)!.state;
        if (aura === null || aura.get(battle)?.lifecycle !== "ACTIVE") {
            return battle;
        }

        return setEnabled(setEnabled(battle, aura, false), aura, true);
    };

    return { hooks, refresh };
}
