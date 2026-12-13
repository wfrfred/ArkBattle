import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { isBound, isStunned } from "../../../../../core/effects/abnormal/index.js";
import { shelter } from "../../../../../core/effects/protection/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../core/hook.js";
import { blockable } from "../../../../../core/unit/capability/blocking/index.js";
import { side } from "../../../../../core/unit/capability/classification/index.js";
import {
    hasOccupancy,
    type Occupancy,
} from "../../../../../core/unit/capability/occupancy/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import { living, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    entered,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";
import { applyStun } from "./attack.js";
import type { Parameters } from "./parameters.js";

export function edge(talent: Parameters["edge"]) {
    if (!talent) {
        return Hooks.empty();
    }

    return Hooks.empty().set(damage.sourceFormula, {
        id: "hoederer/edge",
        priority: 0,
        accepts: (_battle, { request }) => request.nature !== "LOSS",
        invoke(battle, { request: { target } }, value) {
            const scale =
                isStunned(battle, target) || isBound(battle, target)
                    ? talent.controlled
                    : talent.normal;

            return {
                state: battle,
                value: {
                    ...value,
                    attack: { ...value.attack, multiplier: value.attack.multiplier * scale },
                },
            };
        },
    });
}

export function firstStun(ticks: number | null) {
    if (ticks === null) {
        return Hooks.empty();
    }

    const mark: effects.Definition<object, Unit> = {
        id: "hoederer/mark",
        group: { id: "hoederer/mark", type: "UNIQUE", partition: (_battle, source) => source },
        initialize: () => ({}),
        onInstall: (battle, self) => applyStun(battle, self.source!, self.ref.host, ticks),
    };
    const parent: effects.Definition<object, Unit> = {
        id: "hoederer/first-stun",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const host = self.ref.host;

            return update(
                battle,
                host,
                setHook(damage.sourceFormula, {
                    id: `@effect/${self.id}/first-stun`,
                    priority: 2000,
                    accepts(battle, { request }) {
                        const target = request.target.get(battle)!;

                        return (
                            request.nature !== "LOSS" &&
                            blockable.hasBlockable(target) &&
                            target.blockable.relation !== null
                        );
                    },
                    invoke: (battle, { request }, value) => ({
                        state: effects.install(battle, request.target, mark, {
                            source: host,
                            scopes: [ref(self)],
                            enabled: true,
                            resistable: false,
                            durable: false,
                            expiration: { type: "INFINITE" },
                        }).state,
                        value,
                    }),
                }),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(damage.sourceFormula, `@effect/${self.id}/first-stun`),
            ),
    };

    return Hooks.empty().set(entered, {
        id: parent.id,
        priority: 0,
        invoke: (battle, self) => ({
            state: effects.install(battle, ref(self), parent, {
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

type Ally = Unit & Vitality;

function physicalDamage(scale: number): effects.Definition<object, Ally> {
    const id = "hoederer/physical-damage";

    return {
        id,
        group: { id, type: "DEFAULT", priority: scale },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setHook(damage.sourceOutput, {
                    id: `@effect/${self.id}/physical`,
                    priority: 0,
                    accepts: (_battle, { request, basis }) =>
                        request.nature !== "LOSS" && basis.type === "PHYSICAL",
                    invoke: (battle, _context, amount) => ({
                        state: battle,
                        value: amount * scale,
                    }),
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(damage.sourceOutput, `@effect/${self.id}/physical`),
            ),
    };
}

export function cloak(talent: Parameters["cloak"]) {
    if (!talent) {
        return Hooks.empty();
    }

    const { range, physicalScale } = talent;
    const ally = side("ALLY");
    const category = targeting.inCategories(["DEFAULT"]);
    const layers = targeting.inLayers(["GROUND", "AIR"]);
    const field = (id: string, child: effects.Definition<object, Ally>) =>
        contactAura(
            id,
            child,
            (battle, source: Unit & Occupancy) =>
                all(battle)
                    .filter(ally)
                    .filter(
                        targeting.inRange(
                            source.position,
                            fromTiles(range, source.occupancy.direction),
                        ),
                    ),
            (battle, source, target): target is Ally =>
                living(target) &&
                (ref<Unit>(source) === ref(target) ||
                    (category(target) &&
                        layers(target) &&
                        allowsRestrictions(battle, source)(target))),
        );
    const fields = [field("hoederer/cloak", shelter(talent.shelter))];
    if (physicalScale !== null) {
        fields.push(field("hoederer/physical-field", physicalDamage(physicalScale)));
    }

    return Hooks.empty().set(entered, {
        id: "hoederer/cloak",
        priority: 0,
        invoke(battle, self) {
            if (hasOccupancy(self)) {
                const host = ref(self);

                for (const aura of fields) {
                    battle = effects.install(battle, host, aura, {
                        source: host,
                        scopes: [],
                        enabled: true,
                        resistable: false,
                        durable: false,
                        expiration: { type: "INFINITE" },
                    }).state;
                }
            }

            return { state: battle, value: undefined };
        },
    });
}
