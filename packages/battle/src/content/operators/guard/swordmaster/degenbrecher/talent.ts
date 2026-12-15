import type { State } from "../../../../../core/battle/index.js";
import { sourceFormula } from "../../../../../core/battle/resource/hp/damage/index.js";
import { chance } from "../../../../../core/battle/rng.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import {
    hasImmunity,
    isTrembling,
    trembleImmunity,
} from "../../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { all, entered, optional, update, type Unit } from "../../../../../core/unit/index.js";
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
import {
    hasOffense,
    setAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import {
    hasRange,
    resolveRange,
    type Range,
} from "../../../../../core/unit/capability/range/index.js";
import { activationStarted } from "../../../../../core/unit/capability/skill/index.js";
import { applyTremble } from "../../../../common/effects/tremble.js";
import { initialChange } from "../../../common/card.js";
import type { Parameters } from "./parameters.js";

const mark: effects.Definition<object, Unit> = {
    id: "degenbrecher/martial-skill",
    group: null,
    initialize: () => ({}),
};

export function martialArts({ martial, penetration, skill }: Parameters) {
    if (!martial) {
        return Hooks.empty();
    }

    const special = skill.type === "S1" ? null : skill.chance;
    const hooks = Hooks.empty().set(sourceFormula, {
        id: "degenbrecher/martial-arts",
        priority: 0,
        invoke(battle, { source, request }, value) {
            if (!source || request.nature !== "DAMAGE") {
                return { state: battle, value };
            }

            const target = request.target;
            const enhanced =
                special !== null &&
                effects
                    .forHost(battle, source)
                    .some((effect) => effect.definition === mark && effect.lifecycle === "ACTIVE");
            const roll = chance(battle, enhanced ? special : martial.chance);
            battle = roll.state;

            if (roll.value) {
                value = {
                    ...value,
                    attack: {
                        ...value.attack,
                        multiplier: value.attack.multiplier * martial.scale,
                    },
                };

                if (
                    side("ENEMY")(target.get(battle)!) &&
                    !hasImmunity(battle, target, trembleImmunity)
                ) {
                    battle = applyTremble(battle, source, target, martial.ticks);
                }
            }
            if (penetration !== 0 && value.type === "PHYSICAL" && isTrembling(battle, target)) {
                const current = value.penetration;
                value = {
                    ...value,
                    penetration: { ...current, proportional: current.proportional + penetration },
                };
            }

            return { state: battle, value };
        },
    });
    if (special === null) {
        return hooks;
    }

    return hooks.set(activationStarted, {
        id: mark.id,
        priority: 0,
        invoke: (battle, { host, event }) => ({
            state: effects.install(battle, host, mark, {
                source: host,
                scopes: [event.ref],
                expiration: { type: "INFINITE" },
                enabled: true,
                durable: false,
                resistable: false,
            }).state,
            value: undefined,
        }),
    });
}

const id = "degenbrecher/new-contract";

function attackBonus(attack: number) {
    return optional(
        hasOffense,
        setAttackContribution({ id, group: null, value: [modifier({ multiplier: attack })] }),
    );
}

export function passive(contract: Parameters["contract"]) {
    return contract === null ? null : initialChange(id, attackBonus(contract.attack));
}

type Host = Unit & Sided & Range & Occupancy;

interface Contacts {
    readonly seen: ReadonlySet<Ref<Unit>>;
}

export function newContract(contract: Parameters["contract"]) {
    if (!contract) {
        return Hooks.empty();
    }

    const bonus = attackBonus(contract.attack);
    const { ticks } = contract;

    function marker(id: string): effects.Definition<object, Unit> {
        return {
            id,
            group: { type: "UNIQUE", id },
            initialize: () => ({}),
            onInstall: (battle, self) => applyTremble(battle, self.source!, self.ref.host, ticks),
        };
    }

    const contact = marker("degenbrecher/first-contact");
    const blocking = marker("degenbrecher/first-block");

    function attach(
        battle: State,
        source: Ref<Unit>,
        target: Ref<Unit>,
        definition: effects.Definition<object, Unit>,
        durable: boolean,
    ) {
        return effects.install(battle, target, definition, {
            source,
            scopes: [],
            expiration: { type: "INFINITE" },
            enabled: true,
            durable,
            resistable: false,
        }).state;
    }

    function refresh(battle: State, self: effects.Effect<Contacts, Host>) {
        const host = self.ref.host;
        const source = host.get(battle)!;
        if (!isPresent(source)) {
            return battle;
        }

        const targets = all(battle)
            .filter(targeting.damage(source)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND"]))
            .filter(targeting.inRange(source.position, resolveRange(source)))
            .map(ref)
            .filter((target) => !self.state.seen.has(target))
            .toArray();
        if (!targets.length) {
            return battle;
        }

        battle = effects.setState(battle, ref(self), {
            seen: new Set([...self.state.seen, ...targets]),
        });

        for (const target of targets) {
            if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                break;
            }

            battle = attach(battle, host, target, contact, true);
        }

        return battle;
    }

    const aura: effects.Definition<Contacts, Host> = {
        id,
        group: null,
        initialize: () => ({ seen: new Set() }),
        onEnable: refresh,
        onTick: refresh,
    };

    return Hooks.empty()
        .set(entered, {
            id,
            priority: 0,
            invoke(battle, self) {
                battle = update(battle, ref(self), bonus);

                if (hasRange(self) && hasOccupancy(self) && hasSide(self)) {
                    battle = effects.install(battle, ref(self), aura, {
                        source: ref(self),
                        scopes: [],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        durable: true,
                        resistable: false,
                    }).state;
                }

                return { state: battle, value: undefined };
            },
        })
        .set(blocker.acquired, {
            id,
            priority: 0,
            invoke: (battle, { host, relation }) => ({
                state: attach(battle, host, relation.blocked, blocking, false),
                value: undefined,
            }),
        });
}
