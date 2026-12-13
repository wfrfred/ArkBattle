import type { State } from "../../../../../core/battle/index.js";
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

const pending: effects.Definition<object, Unit> = {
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
                battle = effects.install(battle, host, pending, {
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

function reduction(attack: number): effects.Definition<object, Unit & offense.Offense> {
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
    readonly critical: boolean;
    readonly tremble: boolean;
}

export function createPunch({ punch, trembleTicks }: Parameters, chance = punch?.chance) {
    const debuff = punch === null ? null : reduction(punch.attack);

    return {
        sample(battle: State, source: Ref<Unit>) {
            const mark =
                trembleTicks === null
                    ? undefined
                    : effects
                          .forHost(battle, source)
                          .find((e) => e.definition === pending && e.lifecycle === "ACTIVE");
            if (mark) {
                battle = effects.remove(battle, ref(mark), "CONSUMED");
            }

            const rolled =
                chance === undefined ? { state: battle, value: false } : rng.chance(battle, chance);

            return {
                state: rolled.state,
                value: { critical: rolled.value, tremble: mark !== undefined },
            };
        },
        scale: (data: Round) => (data.critical && punch !== null ? punch.scale : 1),
        attach(battle: State, source: Ref<Unit>, target: Ref<Unit>, data: Round) {
            const unit = target.get(battle)!;
            if (data.critical && debuff !== null && punch !== null && offense.hasOffense(unit)) {
                battle = effects.install(battle, ref(unit), debuff, {
                    source,
                    scopes: [],
                    expiration: effects.duration(punch.durationTicks),
                    enabled: true,
                    durable: false,
                    resistable: false,
                }).state;
            }

            return data.tremble &&
                trembleTicks !== null &&
                !hasImmunity(battle, target, trembleImmunity) &&
                source.get(battle)?.lifecycle === "ACTIVE" &&
                target.get(battle)?.lifecycle === "ACTIVE"
                ? applyTremble(battle, source, target, trembleTicks)
                : battle;
        },
    };
}
