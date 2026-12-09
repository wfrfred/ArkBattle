import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import {
    composeEffect,
    install,
    remove,
    setState,
    type Effect,
    type Definition,
} from "../../../../../core/effect/index.js";
import { shelter } from "../../../../../core/effects/protection.js";
import { Hooks } from "../../../../../core/hook.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import {
    hasSide,
    side,
    type Sided,
} from "../../../../../core/unit/capability/classification/index.js";
import {
    hasOccupancy,
    type Occupancy,
} from "../../../../../core/unit/capability/occupancy/index.js";
import { hasRange, type Range } from "../../../../../core/unit/capability/range/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import { living, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, entered, ref, update, type Unit } from "../../../../../core/unit/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { contactAura } from "../../../../common/aura.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import type { Parameters } from "./parameters.js";

type Host = Unit & Sided & Range & Occupancy;

type Recipient = Unit & Vitality & blocker.Blocker;

export function flying(unit: Unit): boolean {
    return (
        blocker.hasBlocker(unit) &&
        unit.blocker.rule.layers.length === 1 &&
        unit.blocker.rule.layers[0] === "AIR"
    );
}

interface State {
    readonly bonus: Ref<Effect<object, Recipient>> | null;
}

function controller(talent: Parameters["talent"]): Definition<State, Recipient> {
    const id = "taraxacum/flight-aura";
    const capacity: Definition<object, Recipient> = {
        id: `${id}/capacity`,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            return update(
                battle,
                self.ref.host,
                blocker.setCapacityContribution({
                    id: `@effect/${self.id}`,
                    group: null,
                    value: [{ type: "ADD", value: talent.capacity }],
                }),
            );
        },
        onDisable: (battle, self) =>
            update(battle, self.ref.host, blocker.removeCapacityContribution(`@effect/${self.id}`)),
    };
    const bonus = composeEffect<object, Recipient, [ReturnType<typeof shelter>, typeof capacity]>(
        { id: `${id}/bonus`, group: null, initialize: () => ({}) },
        [shelter(talent.shelter), capacity],
    );

    function refresh(battle: BattleState, self: Effect<State, Recipient>): BattleState {
        const reference = ref(self);
        const current = reference.get(battle);
        const target = current?.ref.host.get(battle);
        if (current?.lifecycle !== "ACTIVE" || !current.enabled || target?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const previous = current.state.bonus;
        if (!flying(target)) {
            if (previous === null) {
                return battle;
            }

            battle = setState(battle, reference, { bonus: null });

            return remove(battle, previous);
        }

        const attached = previous?.get(battle);
        if (attached !== undefined && attached.lifecycle !== "ENDING") {
            return battle;
        }

        const installed = install(battle, current.ref.host, bonus, {
            source: current.source,
            scopes: [reference],
            enabled: true,
            resistable: false,
            durable: false,
            expiration: { type: "INFINITE" },
        });
        battle = installed.state;

        const latest = reference.get(battle);
        if (latest?.lifecycle !== "ACTIVE" || !latest.enabled || latest.state !== current.state) {
            return installed.value === null ? battle : remove(battle, installed.value);
        }

        return setState(battle, reference, { bonus: installed.value });
    }

    return {
        id,
        group: { type: "DEFAULT", id, priority: 0 },
        initialize: () => ({ bonus: null }),
        onEnable: refresh,
        onTick: refresh,
        onDisable(battle, self) {
            battle = setState(battle, ref(self), { bonus: null });

            return self.state.bonus === null ? battle : remove(battle, self.state.bonus);
        },
    };
}

export function hooks(parameters: Parameters["talent"]) {
    const field = contactAura(
        "taraxacum/aura",
        controller(parameters),
        (battle, source: Host) =>
            all(battle)
                .filter(side(source.side.value))
                .filter(
                    targeting.inRange(
                        source.position,
                        fromTiles(source.range.tiles, source.occupancy.direction),
                    ),
                ),
        (battle, source, target): target is Recipient =>
            living(target) &&
            blocker.hasBlocker(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target) &&
            allowsRestrictions(battle, source)(target),
    );

    return Hooks.empty().set(entered, {
        id: "taraxacum/talent",
        priority: 0,
        invoke(battle, host) {
            if (!hasSide(host) || !hasRange(host) || !hasOccupancy(host)) {
                return { state: battle, value: undefined };
            }

            const source = ref(host);

            return {
                state: install(battle, source, field, {
                    source,
                    scopes: [],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                }).state,
                value: undefined,
            };
        },
    });
}
