import type { Result, State } from "../../../../../core/battle/index.js";
import { completed } from "../../../../../core/battle/resource/hp/damage/index.js";
import * as rng from "../../../../../core/battle/rng.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { hasImmunity, trembleImmunity } from "../../../../../core/effects/abnormal/index.js";
import { dodge } from "../../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { entered, optional, update, setHook, type Unit } from "../../../../../core/unit/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { applyTremble } from "../../../../common/effects/tremble.js";
import { initialChange } from "../../../common/card.js";
import type { Parameters } from "./parameters.js";

const pendingTremble: effects.Definition<object, Unit> = {
    id: "mountain/after-dodge",
    group: { id: "mountain/after-dodge", type: "UNIQUE" },
    initialize: () => ({}),
};
const permanent = {
    scopes: [],
    expiration: { type: "INFINITE" },
    enabled: true,
    durable: true,
    resistable: false,
} as const;

function afterDodge(host: Ref<Unit>) {
    return setHook(completed, {
        id: "mountain/dodge",
        priority: 0,
        invoke(battle, { request, outcome }) {
            if (
                request.target === host &&
                outcome.type === "CANCELLED" &&
                outcome.received.type === "CANCELLED" &&
                outcome.received.reason === "MISS"
            ) {
                battle = effects.install(battle, host, pendingTremble, {
                    ...permanent,
                    source: host,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}

export function defenseTalent(physique: Parameters["physique"]) {
    if (physique === null) {
        return null;
    }

    const boost = vitality.setContribution("defense", {
        id: "mountain/physique",
        group: null,
        value: [modifier({ multiplier: physique.defense })],
    });

    return initialChange("mountain/physique", optional(vitality.hasVitality, boost));
}

export function hooks({ physique, dodge: extra, trembleTicks }: Parameters) {
    if (physique === null) {
        return Hooks.empty();
    }

    const evasions = [dodge(physique.chance, ["PHYSICAL"])];
    if (extra !== null) {
        evasions.push(dodge(extra, ["PHYSICAL"]));
    }

    return Hooks.empty().set(entered, {
        id: "mountain/physique",
        priority: 0,
        invoke(battle, unit) {
            if (vitality.hasVitality(unit)) {
                const host = ref(unit);

                if (trembleTicks !== null) {
                    battle = update(battle, host, afterDodge(host));
                }

                for (const evasion of evasions) {
                    battle = effects.install(battle, host, evasion, {
                        ...permanent,
                        source: host,
                    }).state;
                }
            }

            return { state: battle, value: undefined };
        },
    });
}

function attackReduction(attack: number): effects.Definition<object, Unit & offense.Offense> {
    const id = "mountain/reduce-attack";

    return {
        id,
        group: { id, type: "DEFAULT", priority: -attack },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.setAttackContribution({
                    id,
                    group: null,
                    value: [modifier({ finalScaler: 1 + attack })],
                }),
            ),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, offense.removeAttackContribution(id)),
    };
}

export interface Round {
    readonly heavyPunch: {
        readonly scale: number;
        readonly attackReduction: ReturnType<typeof attackReduction>;
        readonly durationTicks: number;
    } | null;
    readonly trembleTicks: number | null;
}

function createHeavyPunch(punch: Parameters["punch"], chanceOverride: number | null) {
    if (punch === null) {
        return (battle: State) => ({ state: battle, value: null });
    }

    const chance = chanceOverride ?? punch.chance;
    const hit = {
        scale: punch.scale,
        attackReduction: attackReduction(punch.attack),
        durationTicks: punch.durationTicks,
    };

    return (battle: State) => {
        const rolled = rng.chance(battle, chance);

        return { state: rolled.state, value: rolled.value ? hit : null };
    };
}

export function createPunchSampler(
    { punch, trembleTicks }: Parameters,
    chanceOverride: number | null,
) {
    const roll = createHeavyPunch(punch, chanceOverride);

    return (battle: State, host: Ref<Unit>): Result<Round> => {
        const mark =
            trembleTicks === null
                ? undefined
                : effects
                      .forHost(battle, host)
                      .find(
                          (effect) =>
                              effect.definition === pendingTremble && effect.lifecycle === "ACTIVE",
                      );
        if (mark) {
            battle = effects.remove(battle, ref(mark), "CONSUMED");
        }

        const heavyPunch = roll(battle);

        return {
            state: heavyPunch.state,
            value: { heavyPunch: heavyPunch.value, trembleTicks: mark ? trembleTicks : null },
        };
    };
}

export function applyPunchEffects(
    battle: State,
    source: Ref<Unit>,
    target: Ref<Unit>,
    { heavyPunch, trembleTicks }: Round,
) {
    const unit = target.get(battle)!;
    if (heavyPunch && offense.hasOffense(unit)) {
        battle = effects.install(battle, ref(unit), heavyPunch.attackReduction, {
            source,
            scopes: [],
            expiration: effects.duration(heavyPunch.durationTicks),
            enabled: true,
            durable: false,
            resistable: false,
        }).state;
    }

    return trembleTicks !== null &&
        !hasImmunity(battle, target, trembleImmunity) &&
        source.get(battle)?.lifecycle === "ACTIVE" &&
        target.get(battle)?.lifecycle === "ACTIVE"
        ? applyTremble(battle, source, target, trembleTicks)
        : battle;
}
