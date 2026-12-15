import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as decrease from "../../../../../core/battle/resource/hp/decrease.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import {
    groupTag,
    hasSide,
    rank,
    side,
    type Sided,
} from "../../../../../core/unit/capability/classification/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import {
    disappeared,
    hasPresence,
    isPresent,
} from "../../../../../core/unit/capability/presence/index.js";
import { hasRange, resolveRange } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    compose,
    entered,
    optional,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { contactAura, entryAura } from "../../../../common/aura.js";
import { distanceDamage } from "../module.js";
import type { Parameters } from "./parameters.js";

const laterano = groupTag("laterano");
const ally = side("ALLY");
const elite = rank(["ELITE", "BOSS"]);
const markId = "lemuen/wanted";

export function wanted(battle: BattleState, source: Ref<Unit>, target: Unit) {
    return effects
        .forHost(battle, ref(target))
        .some(
            (effect) =>
                effect.definition.id === markId &&
                effect.source === source &&
                effect.lifecycle === "ACTIVE",
        );
}

function sight(battle: BattleState) {
    const ranges = all(battle)
        .filter(ally)
        .filter(laterano)
        .filter(isPresent)
        .filter(hasRange)
        .filter(hasOccupancy)
        .filter((unit) => unit.lifecycle === "ACTIVE")
        .map((unit) => targeting.inRange(unit.position, resolveRange(unit)))
        .toArray();

    return all(battle)
        .filter(elite)
        .filter((target) => ranges.some((inRange) => inRange(target)));
}

function pursuit({ ticks, scale, extra }: NonNullable<Parameters["pursuit"]>) {
    const mark: effects.Definition<object, Unit & Vitality> = {
        id: markId,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const owner = self.source;

            return update(
                battle,
                self.ref.host,
                setHook(decrease.receiving, {
                    id: `@effect/${self.id}/wanted`,
                    priority: 0,
                    invoke(state, context, pending) {
                        if (
                            context.type !== "DAMAGE" ||
                            context.request.nature === "LOSS" ||
                            pending.type !== "NORMAL"
                        ) {
                            return { state, value: pending };
                        }

                        const source = context.request.source?.get(state);
                        if (source?.lifecycle !== "ACTIVE" || !laterano(source)) {
                            return { state, value: pending };
                        }

                        const factor = context.request.source === owner ? scale + extra : scale;

                        return { state, value: { ...pending, amount: pending.amount * factor } };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(decrease.receiving, `@effect/${self.id}/wanted`),
            ),
    };
    const timer: effects.Definition<{ readonly due: number }, Unit & Vitality> = {
        id: "lemuen/in-sight",
        group: null,
        initialize: (battle) => ({ due: battle.tick + ticks }),
        onInstall(battle, self) {
            const reference = ref(self);
            const reset = setHook(disappeared, {
                id: `@effect/${self.id}/pursuit`,
                priority: 0,
                invoke: (state) => ({
                    // Clear the contact too, even when a portal restores presence in the same tick.
                    state: effects.remove(state, reference, "CLEARED"),
                    value: undefined,
                }),
            });

            return update(battle, self.ref.host, optional(hasPresence, reset));
        },
        onEnd: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(hasPresence, removeHook(disappeared, `@effect/${self.id}/pursuit`)),
            ),
        onTick(battle, self) {
            if (battle.tick < self.state.due || self.source === null) {
                return battle;
            }

            const parent = effects.forHost(battle, self.source).find((e) => e.definition === aura);
            if (parent?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const target = self.ref.host;
            battle = effects.remove(battle, ref(self));

            return effects.install(battle, target, mark, {
                source: self.source,
                scopes: [ref(parent)],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: true,
            }).state;
        },
    };
    const aura = contactAura(
        "lemuen/pursuit",
        timer,
        sight,
        (battle, source: Unit & Sided, target): target is Unit & Vitality =>
            targeting.damage(source)(battle)(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target) &&
            !wanted(battle, ref(source), target),
    );

    return aura;
}

type Shooter = Unit & skills.SkillCapability & offense.Offense;

function capacity(id: string, addition: number) {
    return skills.setAmmoContribution({ id, group: null, value: [{ addition, ratio: 0 }] });
}

function extradition({
    attack,
    ammo,
    alliedAmmo,
}: NonNullable<Parameters["extradition"]>): effects.Definition<object, Shooter> {
    const allies = entryAura<object, skills.SkillCapability>(
        "lemuen/allied-ammunition",
        {
            id: "lemuen/extra-ammunition",
            group: null,
            initialize: () => ({}),
            onEnable: (battle, self) =>
                update(battle, self.ref.host, capacity(`@effect/${self.id}/ammo`, alliedAmmo)),
            onDisable: (battle, self) =>
                update(
                    battle,
                    self.ref.host,
                    skills.removeAmmoContribution(`@effect/${self.id}/ammo`),
                ),
        },
        (_battle, source, target): target is Unit & skills.SkillCapability =>
            ref(source) !== ref(target) &&
            ally(target) &&
            laterano(target) &&
            skills.hasSkill(target),
    );

    return {
        id: "lemuen/extradition",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const id = `@effect/${self.id}/extradition`;
            const host = self.ref.host;
            battle = update(
                battle,
                host,
                compose(
                    offense.setAttackContribution({
                        id,
                        group: null,
                        value: [modifier({ multiplier: attack })],
                    }),
                    capacity(id, ammo),
                ),
            );

            return alliedAmmo === 0
                ? battle
                : effects.install(battle, host, allies, {
                      source: host,
                      scopes: [ref(self)],
                      expiration: { type: "INFINITE" },
                      enabled: true,
                      resistable: false,
                      durable: true,
                  }).state;
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/extradition`;
            battle = update(
                battle,
                self.ref.host,
                compose(offense.removeAttackContribution(id), skills.removeAmmoContribution(id)),
            );
            const aura = effects
                .forHost(battle, self.ref.host)
                .find((effect) => effect.definition === allies);

            return aura ? effects.remove(battle, ref(aura)) : battle;
        },
    };
}

export function hooks(parameters: Parameters) {
    const hooks = distanceDamage(parameters.distance);
    if (!parameters.pursuit) {
        return hooks;
    }

    const aura = pursuit(parameters.pursuit);
    const bonus = parameters.extradition && extradition(parameters.extradition);
    const delay: effects.Definition<object, Shooter> = {
        id: "lemuen/extradition-delay",
        group: null,
        initialize: () => ({}),
        onEnd(battle, self, reason) {
            if (reason !== "EXPIRED" || !bonus) {
                return battle;
            }

            return effects.install(battle, self.ref.host, bonus, {
                source: self.ref.host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: true,
            }).state;
        },
    };

    return hooks.set(entered, {
        id: "lemuen/talents",
        priority: 0,
        invoke(battle, unit) {
            if (hasSide(unit)) {
                battle = effects.install(battle, ref(unit), aura, {
                    source: ref(unit),
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                }).state;
            }
            if (parameters.extradition && skills.hasSkill(unit) && offense.hasOffense(unit)) {
                battle = effects.install(battle, ref(unit), delay, {
                    source: ref(unit),
                    scopes: [],
                    expiration: {
                        type: "DEADLINE",
                        tick: battle.tick + parameters.extradition.ticks,
                    },
                    enabled: true,
                    resistable: false,
                    durable: true,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
