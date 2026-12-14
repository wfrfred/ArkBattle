import type { State as BattleState } from "../../../../../../../core/battle/index.js";
import { next } from "../../../../../../../core/battle/rng.js";
import { ref, type Ref } from "../../../../../../../core/common/ref.js";
import * as effects from "../../../../../../../core/effect/index.js";
import * as abnormal from "../../../../../../../core/effects/abnormal/index.js";
import { enemyBursts } from "../../../../../../../core/effects/elemental/index.js";
import { untargetable } from "../../../../../../../core/effects/visibility.js";
import type { TilePosition } from "../../../../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../../../../core/hook.js";
import {
    side,
    type Ranked,
    type Sided,
    type Tags,
} from "../../../../../../../core/unit/capability/classification/index.js";
import {
    hasElemental,
    type Elemental,
} from "../../../../../../../core/unit/capability/elemental/index.js";
import type { Facing } from "../../../../../../../core/unit/capability/facing/index.js";
import type { Hitbox } from "../../../../../../../core/unit/capability/hitbox/capability.js";
import type { Layer } from "../../../../../../../core/unit/capability/layer/index.js";
import type { Offense } from "../../../../../../../core/unit/capability/offense/index.js";
import type { ActivationRef } from "../../../../../../../core/unit/capability/skill/index.js";
import {
    hasTargetable,
    type Targetable,
} from "../../../../../../../core/unit/capability/targetable/capability.js";
import {
    hasVitality,
    resolveDefense,
    resolveResistance,
    type Vitality,
} from "../../../../../../../core/unit/capability/vitality/index.js";
import * as units from "../../../../../../../core/unit/index.js";
import * as capabilities from "../../../../../../common/capabilities.js";
import { candleMark, marked, permanent } from "../../effect.js";
import type { Parameters } from "../../parameters.js";
import { admission, listener, minimum } from "./damage.js";

type Original = units.Unit & Vitality;

type Heartcandle = units.Unit &
    Sided &
    Ranked &
    Tags &
    Targetable &
    Facing &
    Layer &
    Hitbox &
    Vitality &
    Elemental &
    Offense;

const neutral = side("NEUTRAL");

export function isCandle(battle: BattleState, unit: units.Unit) {
    return neutral(unit) && marked(battle, ref(unit), candleMark);
}

const link: effects.Definition<object, units.Unit> = {
    id: "heartcandle/link",
    group: null,
    initialize: () => ({}),
    onEnd(battle, self, reason) {
        return reason === "CANCELLED" && self.ref.host.get(battle)?.lifecycle === "ACTIVE"
            ? units.remove(battle, self.ref.host, { reason: "EXPIRED" })
            : battle;
    },
};

function hooks(original: Ref<Original>, activation: ActivationRef) {
    const relay = listener(original);

    return Hooks.empty().set(units.entered, {
        id: "heartcandle/entered",
        priority: 0,
        invoke(battle, self) {
            if (!hasVitality(self) || !hasElemental(self) || !hasTargetable(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);
            if (
                activation.get(battle)?.lifecycle !== "ACTIVE" ||
                original.get(battle)?.lifecycle !== "ACTIVE"
            ) {
                return {
                    state: units.remove(battle, host, { reason: "EXPIRED" }),
                    value: undefined,
                };
            }

            const initial = { ...permanent, source: host };
            battle = effects.install(battle, host, link, {
                ...initial,
                scopes: [original, activation],
            }).state;

            for (const effect of [
                candleMark,
                untargetable,
                admission,
                minimum,
                relay,
                abnormal.stunImmunity,
                abnormal.silenceImmunity,
                abnormal.frozenImmunity,
                abnormal.sleepImmunity,
                abnormal.levitateImmunity,
                abnormal.disarmImmunity,
            ]) {
                battle = effects.install<object, typeof self>(battle, host, effect, initial).state;
            }

            return { state: battle, value: undefined };
        },
    });
}

export function summon(
    battle: BattleState,
    original: Original,
    activation: ActivationRef,
    tile: TilePosition,
    skill: Extract<Parameters["skill"], { type: "S3" }>,
) {
    const definition = {
        id: "enemy_5601_entlec",
        hooks: hooks(ref(original), activation),
        side: { value: "NEUTRAL" },
        rank: { value: "ELITE" },
        tags: { groups: [], filters: [] },
        targetable: capabilities.targetable("DEFAULT", "ROUTE_DISTANCE", 0),
        facing: { restrictions: [] },
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.2 } },
        vitality: capabilities.vitality({
            maxHp: original.vitality.health.hp * skill.hpScale,
            defense: resolveDefense(battle, original) * skill.defenseScale,
            resistance: resolveResistance(battle, original) * skill.resistanceScale,
            recoverySpeed: 0,
        }),
        elemental: capabilities.elemental({
            maxEp: 1000,
            elementResistance: 0,
            damageResistance: 0,
            bursts: enemyBursts,
        }),
        offense: capabilities.offense(1000),
    } satisfies Heartcandle["definition"];
    const x = next(battle);
    const y = next(x.state);
    const candle = units.initialize(y.state, {
        definition,
        position: [tile[0] + (x.value - 0.5) * 0.7, tile[1] + (y.value - 0.5) * 0.7],
        hooks: Hooks.empty(),
        initial: { facing: { direction: "RIGHT" } },
    });

    return units.add(candle.state, candle.value);
}

export function clearCandles(battle: BattleState) {
    const targets = units
        .all(battle)
        .filter((unit) => isCandle(battle, unit))
        .map(ref)
        .toArray();

    for (const target of targets) {
        battle = units.remove(battle, target, { reason: "EXPIRED" });
    }

    return battle;
}
