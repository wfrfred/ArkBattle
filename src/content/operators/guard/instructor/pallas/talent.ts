import type { State as BattleState } from "../../../../../core/battle/index.js";
import { sourceOutput } from "../../../../../core/battle/resource/hp/damage/index.js";
import { heal } from "../../../../../core/battle/resource/hp/healing/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { forHost, install, type Definition } from "../../../../../core/effect/index.js";
import { healFree } from "../../../../../core/effects/protection/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../core/hook.js";
import { groupTag, side } from "../../../../../core/unit/capability/classification/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { hasOffense, type Offense } from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import { living, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    entered,
    setHook,
    removeHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { entryAura } from "../../../../common/aura.js";
import type { Parameters } from "./parameters.js";
import { peak } from "./peak.js";

type Ally = Unit & Vitality;

const minos = groupTag("minos");
const ally = side("ALLY");
const category = targeting.inCategories(["DEFAULT"]);
const layers = targeting.inLayers(["GROUND", "AIR"]);

function eligible(battle: BattleState, source: Unit, target: Unit): target is Ally {
    return (
        living(target) &&
        ally(target) &&
        isPresent(target) &&
        category(target) &&
        layers(target) &&
        allowsRestrictions(battle, source)(target)
    );
}

function acceptsHealing(battle: BattleState, target: Unit) {
    return !forHost(battle, ref(target)).some(
        (effect) => effect.definition === healFree && effect.lifecycle === "ACTIVE",
    );
}

function onEntry<S extends object>(definition: Definition<S, Unit>) {
    return Hooks.empty().set(entered, {
        id: definition.id,
        priority: 0,
        invoke: (battle, self) => ({
            state: install(battle, ref(self), definition, {
                source: ref(self),
                scopes: [],
                enabled: true,
                resistable: false,
                durable: false,
                expiration: { type: "INFINITE" },
            }).state,
            value: undefined,
        }),
    });
}

export function birthOfAHero(hero: Parameters["hero"]) {
    if (hero === null) {
        return Hooks.empty();
    }

    const aura = entryAura(
        "pallas/birth-of-a-hero",
        peak("pallas/hero-peak", hero),
        (battle, source, target): target is Ally & Offense =>
            eligible(battle, source, target) && minos(target) && hasOffense(target),
    );

    return onEntry(aura);
}

const mark = {
    id: "pallas/minos-mark",
    group: null,
    initialize: () => ({}),
} satisfies Definition<object, Ally>;

function recovery(
    id: string,
    power: number,
    select: (battle: BattleState, source: Unit) => readonly Ref<Ally>[],
) {
    return onEntry({
        id,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const host = self.ref.host;

            return update(
                battle,
                host,
                setHook(sourceOutput, {
                    id: `@effect/${self.id}/healing`,
                    priority: 0,
                    accepts: (_battle, { request }) => request.nature !== "LOSS",
                    invoke(battle, _context, value) {
                        const targets = select(battle, host.get(battle)!);

                        for (const target of targets) {
                            battle = heal(battle, {
                                source: host,
                                target,
                                parameters: { power, multiplier: 1 },
                            }).state;
                        }

                        return { state: battle, value };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(sourceOutput, `@effect/${self.id}/healing`)),
    });
}

export function goddess({ goddess, front }: Parameters) {
    if (goddess === null) {
        return Hooks.empty();
    }

    const local = recovery("pallas/local-healing", goddess.local, (battle, source) => {
        if (!hasOccupancy(source)) {
            return [];
        }

        const within = targeting.inRange(
            source.position,
            fromTiles(front, source.occupancy.direction),
        );

        return all(battle)
            .filter(within)
            .filter(
                (target): target is Ally =>
                    eligible(battle, source, target) && acceptsHealing(battle, target),
            )
            .map(ref)
            .toArray();
    });
    if (goddess.global === null) {
        return local;
    }

    const aura = entryAura(
        "pallas/minos-field",
        mark,
        (battle, source, target): target is Ally =>
            ref(source) === ref(target) ||
            (minos(target) && eligible(battle, source, target) && acceptsHealing(battle, target)),
    );
    const global = recovery("pallas/minos-healing", goddess.global, (battle, source) =>
        all(battle)
            .filter((target): target is Ally => eligible(battle, source, target))
            .filter((target) =>
                forHost(battle, ref(target)).some(
                    (effect) => effect.definition.id === mark.id && effect.lifecycle === "ACTIVE",
                ),
            )
            .map(ref)
            .toArray(),
    );

    return local.merge(onEntry(aura)).merge(global);
}
