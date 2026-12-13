import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { heal } from "../../../../../core/battle/resource/hp/healing/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasSide, type Sided } from "../../../../../core/unit/capability/classification/index.js";
import {
    burstStarting,
    hasElemental,
    recoveryStarted,
    type Elemental,
} from "../../../../../core/unit/capability/elemental/index.js";
import {
    hasOffense,
    resolveAttack,
    setAttackContribution,
    removeAttackContribution,
    type Offense,
} from "../../../../../core/unit/capability/offense/index.js";
import {
    hasVitality,
    resolveMaxHp,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    compose,
    entered,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { contactAura, type ContactSampling } from "../../../../common/aura.js";
import type { Parameters } from "./parameters.js";

type Talent = NonNullable<Parameters["ignition"]>;

type Target = Unit & Vitality & Elemental;

export function globalFireAura(
    id: string,
    listener: effects.Definition<object, Target>,
    sampling?: ContactSampling,
) {
    return contactAura(
        id,
        listener,
        (battle, source: Unit & Sided) =>
            all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"])),
        (_battle, _source, target): target is Target => hasVitality(target) && hasElemental(target),
        sampling,
    );
}

function attackBoost(attack: number): effects.Definition<object, Unit & Offense> {
    const id = "blaze2/ignition-attack";

    return {
        id,
        group: { id, type: "EXTEND" },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setAttackContribution({
                    id,
                    group: null,
                    value: [modifier({ multiplier: attack })],
                }),
            ),
        onDisable: (battle, self) => update(battle, self.ref.host, removeAttackContribution(id)),
    };
}

function listener(talent: Talent): effects.Definition<object, Target> {
    const boost =
        talent.boost === null
            ? null
            : { definition: attackBoost(talent.boost.attack), ticks: talent.boost.durationTicks };

    return {
        id: "blaze2/ignition",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const id = `@effect/${self.id}/ignition`;
            const target = self.ref.host;

            return update(
                battle,
                target,
                compose(
                    setHook(burstStarting, {
                        id,
                        priority: 0,
                        accepts: (_battle, { event }) => event.type === "BURN",
                        invoke(battle) {
                            const source = self.source?.get(battle);
                            if (source?.lifecycle !== "ACTIVE" || !hasVitality(source)) {
                                return { state: battle, value: undefined };
                            }

                            const host = ref(source);
                            battle = heal(battle, {
                                source: host,
                                target: host,
                                parameters: {
                                    power: resolveMaxHp(
                                        source.definition.vitality,
                                        source.vitality,
                                    ),
                                    multiplier: talent.healing,
                                },
                            }).state;
                            const current = host.get(battle);
                            if (boost && current?.lifecycle === "ACTIVE" && hasOffense(current)) {
                                battle = effects.install(battle, ref(current), boost.definition, {
                                    source: host,
                                    scopes: [],
                                    expiration: {
                                        type: "DEADLINE",
                                        tick: battle.tick + boost.ticks,
                                    },
                                    durable: false,
                                    enabled: true,
                                    resistable: false,
                                }).state;
                            }

                            return { state: battle, value: undefined };
                        },
                    }),
                    setHook(recoveryStarted, {
                        id,
                        priority: 0,
                        accepts: (_battle, { event }) => event.type === "BURN",
                        invoke(battle) {
                            const source = self.source?.get(battle);
                            if (source?.lifecycle === "ACTIVE" && hasOffense(source)) {
                                const request = damage.createRequest({
                                    source: ref(source),
                                    target,
                                    applyWay: "NONE",
                                    attackHit: null,
                                    parameters: {
                                        type: "ELEMENTAL",
                                        attack: {
                                            power: resolveAttack(battle, source),
                                            multiplier: talent.scale,
                                        },
                                    },
                                });
                                battle = damage.deal(battle, request).state;
                            }

                            return { state: battle, value: undefined };
                        },
                    }),
                ),
            );
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/ignition`;

            return update(
                battle,
                self.ref.host,
                compose(removeHook(burstStarting, id), removeHook(recoveryStarted, id)),
            );
        },
    };
}

export function ignition(talent: Parameters["ignition"]) {
    if (talent === null) {
        return Hooks.empty();
    }

    const aura = globalFireAura("blaze2/ignition-aura", listener(talent), {
        intervalTicks: 3,
        firstDelayTicks: 0,
    });

    return Hooks.empty().set(entered, {
        id: aura.id,
        priority: 0,
        invoke(battle, unit) {
            if (!hasSide(unit)) {
                return { state: battle, value: undefined };
            }

            const host = ref(unit);
            battle = effects.install(battle, host, aura, {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                durable: true,
                resistable: false,
                enabled: true,
            }).state;

            return { state: battle, value: undefined };
        },
    });
}
