import * as ep from "../../core/battle/resource/ep/damage/index.js";
import * as hp from "../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../core/battle/targeting/index.js";
import {
    assertNonnegativeNumber,
    assertPositiveNumber,
    assertPositiveSafeInteger,
} from "../../core/common/assert.js";
import { topK } from "../../core/common/collection/order.js";
import type { Ref } from "../../core/common/ref.js";
import * as effects from "../../core/effect/index.js";
import {
    frozenImmunity,
    silenceImmunity,
    sleepImmunity,
    stun,
    stunImmunity,
} from "../../core/effects/abnormal/index.js";
import { invisible } from "../../core/effects/visibility.js";
import { Hooks } from "../../core/hook.js";
import { secondsToTicks, TICKS_PER_SECOND } from "../../core/tick.js";
import * as actions from "../../core/unit/capability/action/index.js";
import { hasElemental } from "../../core/unit/capability/elemental/index.js";
import type { Hitbox } from "../../core/unit/capability/hitbox/capability.js";
import type { Layer } from "../../core/unit/capability/layer/index.js";
import type { Occupancy } from "../../core/unit/capability/occupancy/index.js";
import {
    resolveAttack,
    sampleHit,
    type Offense,
} from "../../core/unit/capability/offense/index.js";
import {
    hasTargetable,
    type Targetable,
} from "../../core/unit/capability/targetable/capability.js";
import { canReceiveHp, living, type Vitality } from "../../core/unit/capability/vitality/index.js";
import { isPresent } from "../../core/unit/capability/presence/index.js";
import { all, entered, ref, remove, type Unit } from "../../core/unit/index.js";
import { parseBlackboard, value } from "../../data/blackboard.js";
import { denseArray, record, type JsonObject } from "../../data/json.js";
import { actionAttributes, offense, targetable, vitality } from "../common/capabilities.js";
import type { Device } from "./device.js";
import {
    resolveParameters,
    type Configuration,
    type Parameters as BaseParameters,
} from "./parameters.js";

type Tentacle = Device &
    Occupancy &
    Vitality &
    Targetable &
    Hitbox &
    Layer &
    Offense &
    actions.ActionCapability;

export type Definition = Tentacle["definition"];

export interface Parameters extends BaseParameters {
    readonly attack: number;
    readonly growthTicks: number;
    readonly lifetimeTicks: number;
    readonly epDamageRatio: number;
}

const id = "trap_039_dstnta";
const larvalEffects = [invisible, stunImmunity, silenceImmunity, frozenImmunity, sleepImmunity];

export function resolve(
    config: Configuration,
    character: JsonObject,
    epDamageRatio: number,
): Parameters {
    const base = resolveParameters(config, character, id);
    assertNonnegativeNumber(epDamageRatio, "tentacle EP damage ratio");

    if (config.phase !== "PHASE_0") {
        throw new TypeError("unsupported tentacle phase");
    }

    const phase = record(denseArray(character.phases, "tentacle phases")[0], "tentacle phase");
    let attack: number | undefined;

    for (const frame of denseArray(phase.attributesKeyFrames, "tentacle keyframes")) {
        const data = record(record(frame, "tentacle frame").data, "tentacle attributes");
        assertPositiveNumber(data.atk, "tentacle attack");

        if (
            (attack !== undefined && attack !== data.atk) ||
            data.def !== 0 ||
            data.magicResistance !== 0 ||
            data.attackSpeed !== 100 ||
            data.baseAttackTime !== 1
        ) {
            throw new TypeError("unsupported tentacle combat attributes");
        }

        attack = data.atk;
    }

    const talent = record(denseArray(character.talents, "tentacle talents")[0], "tentacle talent");
    const candidate = record(
        denseArray(talent.candidates, "tentacle candidates")[0],
        "tentacle growth",
    );
    const board = parseBlackboard(candidate.blackboard, "tentacle growth", {
        allowEmptyKeys: false,
        allowMissingValueStr: false,
    });
    const growthTicks = secondsToTicks(value(board, "grow_duration"));
    const lifetimeTicks = secondsToTicks(value(board, "duration"));
    assertPositiveSafeInteger(growthTicks, "tentacle growth");
    assertPositiveSafeInteger(lifetimeTicks, "tentacle lifetime");

    return { ...base, attack: attack!, growthTicks, lifetimeTicks, epDamageRatio };
}

const lifetime: effects.Definition<object, Unit> = {
    id: "tentacle/lifetime",
    group: null,
    initialize: () => ({}),
    onEnd: (battle, self, reason) =>
        reason === "EXPIRED" ? remove(battle, self.ref.host, { reason: "EXPIRED" }) : battle,
};

interface Feeding {
    readonly target: Ref<Unit & Vitality>;
}

function feeding(epDamageRatio: number): actions.Definition<object, Feeding, Device & Offense> {
    return {
        id: "sktok_dstnta",
        normalAttack: false,
        applyWay: "MELEE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const candidates = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(source.position, [
                        { type: "CIRCLE", offset: [0, 0], radius: 1 },
                    ]),
                );
            const [target] = topK(candidates, 1, (a, b) => a.ref.id - b.ref.id);

            return { state: battle, value: target ? { target: ref(target) } : null };
        },
        onTick(battle, host, self) {
            const { target } = self.state;
            const victim = target.get(battle);
            if (!victim || !living(victim) || !isPresent(victim)) {
                return actions.cancel(battle, ref(self), "TARGET_LOST");
            }

            const elapsed = battle.tick - self.startedAtTick;
            if (elapsed === 0 || elapsed % TICKS_PER_SECOND !== 0) {
                return battle;
            }

            const source = host.get(battle)!;
            const power = resolveAttack(battle, source);
            const hit = sampleHit(battle, source, "PHYSICAL");
            battle = hp.deal(
                hit.state,
                hp.createRequest({
                    source: host,
                    target,
                    applyWay: "MELEE",
                    attackHit: hit.value,
                    parameters: { type: "PHYSICAL", attack: { power } },
                }),
            ).state;
            const current = target.get(battle);
            if (
                hit.value !== "HIT" ||
                ref(self).get(battle)?.lifecycle !== "ACTIVE" ||
                !current ||
                !living(current)
            ) {
                return battle;
            }
            if (hasElemental(current)) {
                battle = ep.deal(battle, {
                    source: host,
                    target: ref(current),
                    applyWay: "MELEE",
                    attackType: "NORMAL",
                    nature: "DAMAGE",
                    parameters: { type: "NEURAL", power: power * epDamageRatio },
                }).state;
            }
            if (ref(self).get(battle)?.lifecycle !== "ACTIVE" || !canReceiveHp(battle, target)) {
                return battle;
            }

            return effects.install(battle, target, stun, {
                source: host,
                scopes: [],
                expiration: effects.duration(TICKS_PER_SECOND),
                enabled: true,
                resistable: false,
                durable: false,
            }).state;
        },
    };
}

export function create(parameters: Parameters): Definition {
    const feed = feeding(parameters.epDamageRatio);

    return {
        id,
        side: { value: "ENEMY" },
        profession: { base: "TRAP", sub: null, extra: [] },
        tags: { groups: parameters.groupTags, filters: [] },
        occupancy: { slot: "OCCUPANT" },
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        targetable: targetable("DEFAULT", "CREATION_ORDER", parameters.taunt),
        vitality: vitality({ ...parameters, defense: 0, resistance: 0 }),
        offense: offense(parameters.attack),
        action: { ...actionAttributes(100, 1), engagementAttack: null, definitions: [feed] },
        hooks: Hooks.empty().set(entered, {
            id: "tentacle/growth",
            priority: 0,
            invoke(battle, self) {
                if (!hasTargetable(self) || !actions.hasAction(self)) {
                    return { state: battle, value: undefined };
                }

                const host = ref(self);
                const readyAtTick = battle.tick + parameters.growthTicks;
                const action = self.action.actions.get(feed)!;
                // Revealing the larva must not unlock feeding.
                battle = actions.setCooldown(battle, ref(action), { periodTicks: 0, readyAtTick });
                const initial = {
                    source: host,
                    scopes: [],
                    enabled: true,
                    resistable: false,
                    durable: true,
                };

                for (const definition of larvalEffects) {
                    battle = effects.install(battle, host, definition, {
                        ...initial,
                        expiration: { type: "DEADLINE", tick: readyAtTick },
                    }).state;
                }

                battle = effects.install(battle, host, lifetime, {
                    ...initial,
                    expiration: { type: "DEADLINE", tick: battle.tick + parameters.lifetimeTicks },
                }).state;

                return { state: battle, value: undefined };
            },
        }),
    };
}
