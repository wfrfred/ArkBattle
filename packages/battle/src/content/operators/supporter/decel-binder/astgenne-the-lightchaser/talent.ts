import type { State } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { advance, periodic, type PeriodicTimer } from "../../../../../core/common/timer.js";
import * as effects from "../../../../../core/effect/index.js";
import { sluggish } from "../../../../../core/effects/abnormal/index.js";
import { fragile, artsDamageEnhance } from "../../../../../core/effects/damage.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    hasSide,
    hasProfession,
    side,
    type Sided,
} from "../../../../../core/unit/capability/classification/index.js";
import {
    hasOccupancy,
    type Occupancy,
} from "../../../../../core/unit/capability/occupancy/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { hasRange, type Range } from "../../../../../core/unit/capability/range/index.js";
import {
    allowsRestrictions,
    hasTargetable,
} from "../../../../../core/unit/capability/targetable/capability.js";
import { living, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, compose, entered, update, type Unit } from "../../../../../core/unit/index.js";
import { contactAura, entryAura } from "../../../../common/aura.js";
import { contactRecoverySpeed } from "../module.js";
import type { Parameters } from "./parameters.js";

type Modeler = Unit & actions.ActionCapability & offense.Offense;

type Source = Unit & Sided & Range & Occupancy;

type Target = Unit & Vitality;

function permanent(source: Ref<Unit>, scopes: effects.Initial["scopes"] = []): effects.Initial {
    return {
        source,
        scopes,
        enabled: true,
        durable: false,
        resistable: false,
        expiration: { type: "INFINITE" },
    };
}

function modeling(source: Ref<Modeler>, config: NonNullable<Parameters["modeling"]>) {
    const id = "astgenne-the-lightchaser/modeling";

    function apply(battle: State, self: effects.StackEffect<object, Modeler>) {
        const key = `@effect/${self.id}/modeling`;
        const speed = actions.setSpeedContribution({
            id: key,
            group: null,
            value: [modifier({ addition: self.stackCount * config.speed })],
        });

        return update(
            battle,
            source,
            self.stackCount === config.limit && config.attack > 0
                ? compose(
                      speed,
                      offense.setAttackContribution({
                          id: key,
                          group: null,
                          value: [modifier({ multiplier: config.attack })],
                      }),
                  )
                : speed,
        );
    }

    const bonus: effects.StackDefinition<object, Modeler> = {
        id,
        group: {
            id,
            type: "STACK",
            merge: (current) => current + 1,
            maxCount: config.limit,
            maxEffectiveCount: null,
            refreshAtMax: false,
            expirationPolicy: "END",
        },
        initialize: () => ({}),
        onEnable: apply,
        onStackChange: (battle, self) =>
            self.lifecycle === "ACTIVE" ? apply(battle, self) : battle,
        onDisable(battle, self) {
            const key = `@effect/${self.id}/modeling`;

            return update(
                battle,
                source,
                compose(
                    actions.removeSpeedContribution(key),
                    offense.removeAttackContribution(key),
                ),
            );
        },
    };
    const listener = {
        id: "astgenne-the-lightchaser/slow-listener",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            effects.setStartedHook(battle, ref(self), {
                id: `@effect/${self.id}/sluggish`,
                priority: 0,
                accepts(current, incoming) {
                    const input = incoming.get(current);

                    return input?.definition.id === sluggish.id && input.source === source;
                },
                invoke(current) {
                    return {
                        state: effects.install(current, source, bonus, {
                            ...permanent(source),
                            stackCount: 1,
                        }).state,
                        value: undefined,
                    };
                },
            }),
        onDisable: (battle, self) =>
            effects.removeStartedHook(battle, ref(self), `@effect/${self.id}/sluggish`),
    } satisfies effects.Definition<object, Unit>;

    return entryAura(
        "astgenne-the-lightchaser/modeling-field",
        listener,
        (_battle, _host, target): target is Unit =>
            side("ENEMY")(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target) &&
            targeting.inCategories(["DEFAULT"])(target),
    );
}

const markerId = "astgenne-the-lightchaser/contact";
const checkId = "astgenne-the-lightchaser/analysis";
const checkTicks = secondsToTicks(0.1);

interface Analysis {
    readonly check: PeriodicTimer;
    readonly upgrade: PeriodicTimer | null;
    readonly weak: Ref<effects.Effect> | null;
}

function analysis(source: Ref<Source>, config: NonNullable<Parameters["analysis"]>) {
    const low = fragile("GENERAL", config.initial);
    const high = fragile("GENERAL", config.maximum);

    function attach(battle: State, self: effects.Effect<Analysis, Target>) {
        const identity = ref(self);
        const child = effects.install(
            battle,
            self.ref.host,
            self.state.upgrade === null ? high : low,
            permanent(source, [identity]),
        );
        const current = identity.get(child.state);

        return current?.lifecycle === "ACTIVE"
            ? effects.setState(child.state, identity, { ...current.state, weak: child.value })
            : child.state;
    }

    const check: effects.Definition<Analysis, Target> = {
        id: checkId,
        group: null,
        initialize: () => ({
            check: periodic(checkTicks),
            upgrade: periodic(config.delayTicks),
            weak: null,
        }),
        onEnable: attach,
        onDisable: (battle, self) =>
            self.state.weak ? effects.remove(battle, self.state.weak) : battle,
        onTick(battle, self) {
            const rate = effects.resolveRate(battle, self);
            const sampled = advance(self.state.check, rate);
            if (
                sampled.triggered &&
                !effects
                    .forHost(battle, self.ref.host)
                    .some(
                        (effect) =>
                            effect.definition.id === markerId &&
                            effect.source === source &&
                            effect.lifecycle === "ACTIVE",
                    )
            ) {
                return effects.remove(battle, ref(self));
            }

            const upgrade = self.state.upgrade && advance(self.state.upgrade, rate);
            battle = effects.setState(battle, ref(self), {
                ...self.state,
                check: sampled.timer,
                upgrade: upgrade && !upgrade.triggered ? upgrade.timer : null,
            });

            if (!upgrade?.triggered) {
                return battle;
            }
            if (self.state.weak) {
                battle = effects.remove(battle, self.state.weak);
            }

            const current = ref(self).get(battle);

            return current?.lifecycle === "ACTIVE" ? attach(battle, current) : battle;
        },
    };
    const marker: effects.Definition<object, Target> = {
        id: markerId,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const target = self.ref.host;
            if (
                effects
                    .forHost(battle, target)
                    .some((effect) => effect.definition === check && effect.lifecycle !== "ENDING")
            ) {
                return battle;
            }

            return effects.install(battle, target, check, permanent(source, [source])).state;
        },
    };

    return contactAura(
        "astgenne-the-lightchaser/analysis-field",
        marker,
        (battle, owner: Source) =>
            all(battle)
                .filter(targeting.damage(owner, () => true)(battle))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(
                    targeting.inRange(
                        owner.position,
                        fromTiles(owner.range.tiles, owner.occupancy.direction),
                    ),
                ),
        (battle, owner, target): target is Target => targeting.damage(owner)(battle)(target),
    );
}

function enhancement(config: NonNullable<Parameters["enhance"]>) {
    return contactAura(
        "astgenne-the-lightchaser/arts-field",
        artsDamageEnhance(config.ratio),
        (battle, owner: Source) =>
            all(battle)
                .filter(side(owner.side.value))
                .filter(
                    targeting.inRange(
                        owner.position,
                        fromTiles(config.range, owner.occupancy.direction),
                    ),
                ),
        (battle, owner, target): target is Unit =>
            living(target) &&
            hasProfession(target) &&
            target.definition.profession.base !== "TOKEN" &&
            target.definition.profession.base !== "TRAP" &&
            targeting.inLayers(["GROUND", "AIR"])(target) &&
            hasTargetable(target) &&
            target.targetable.category === "DEFAULT" &&
            allowsRestrictions(battle, owner)(target),
    );
}

export function talents(parameters: Parameters) {
    const arts = parameters.enhance ? enhancement(parameters.enhance) : null;
    const hooks = contactRecoverySpeed(parameters.recoverySpeed);
    if (!parameters.modeling) {
        return hooks;
    }

    const model = parameters.modeling;

    return hooks.set(entered, {
        id: "astgenne-the-lightchaser/talents",
        priority: 0,
        invoke(battle, self) {
            const owner = ref(self).get(battle);
            if (
                owner?.lifecycle !== "ACTIVE" ||
                !hasSide(owner) ||
                !hasRange(owner) ||
                !hasOccupancy(owner) ||
                !actions.hasAction(owner) ||
                !offense.hasOffense(owner)
            ) {
                return { state: battle, value: undefined };
            }

            const source = ref(owner);
            const initial = permanent(source);
            battle = effects.install(battle, source, modeling(source, model), initial).state;

            if (parameters.analysis) {
                battle = effects.install(
                    battle,
                    source,
                    analysis(source, parameters.analysis),
                    initial,
                ).state;
            }
            if (arts) {
                battle = effects.install(battle, source, arts, initial).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
