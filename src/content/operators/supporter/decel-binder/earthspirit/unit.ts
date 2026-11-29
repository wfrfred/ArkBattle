import type { State } from "../../../../../core/battle/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import * as modifier from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import { ATTACK_BEHAVIOR, sluggish } from "../../../../../core/effects/control.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    resolveAttack,
    setAttackContribution,
    removeAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { ref, update, type Unit } from "../../../../../core/unit/index.js";
import { create as attack, faceTarget } from "../../../../common/actions/attack.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { normalDamage } from "../../../../common/output.js";
import { createBolt } from "../../../../common/projectiles/bolt.js";
import { hatred, rangeDamageCandidates } from "../../../../common/targeting.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { operatorId, type Parameters } from "./parameters.js";

type Earthspirit = Operator &
    actions.ActionCapability<Earthspirit> &
    skills.SkillCapability<Earthspirit>;

function candidates(battle: State, self: Earthspirit, range: Parameters["range"]) {
    const d = self.occupancy.direction;

    return rangeDamageCandidates(battle, self, {
        origin: self.position,
        range: d === null ? [] : fromTiles(range, d),
        layers: ["GROUND", "AIR"],
        categories: ["DEFAULT"],
    });
}

function slow(battle: State, source: Ref<Unit> | null, target: Ref<Unit>, ticks: number) {
    return install(battle, target, sluggish, {
        source,
        scopes: [],
        expiration: { type: "DURATION", duration: ticks, remaining: ticks, rate: 1 },
        enabled: true,
    }).state;
}

const launch = createBolt<Earthspirit, { attack: number; ticks: number }>(
    "projectile_skgoat",
    10,
    (battle, host, target, snapshot) => {
        battle = slow(battle, host.get(battle) === undefined ? null : host, target, snapshot.ticks);
        const source = host.get(battle);
        const identity = source === undefined ? null : host;

        return normalDamage(battle, {
            source: identity,
            killer: identity,
            target,
            type: "ARTS",
            applyWay: "RANGED",
            power: source ? resolveAttack(battle, source) : snapshot.attack,
        }).state;
    },
);

function skill(p: Parameters) {
    const s = p.skill;
    const base = { id: s.id, sp: s.sp, initialize: (state: State) => ({ state, value: {} }) };
    const activation = {
        trigger: s.trigger,
        cost: s.cost,
        requirement: s.cost,
        ignoreRestrictions: [],
    };
    if (s.type === "ATTACK_UP") {
        return {
            ...base,
            activation: {
                ...activation,
                initialize: () => ({
                    state: {},
                    duration: { type: "TIME", durationTicks: s.durationTicks },
                }),
                onStart: (battle, host) =>
                    update(
                        battle,
                        host,
                        setAttackContribution({
                            id: s.id,
                            group: null,
                            value: [modifier.create({ multiplier: s.attackBonus })],
                        }),
                    ),
                onEnd: (battle, host) => update(battle, host, removeAttackContribution(s.id)),
            },
        } satisfies skills.Definition<object, object, Earthspirit>;
    }

    interface Timers {
        next: ReadonlyMap<Ref<Unit>, number>;
    }

    const pulse: skills.ActivationCallback<object, Timers, Earthspirit> = (
        battle,
        host,
        active,
    ) => {
        const self = host.get(battle);
        if (self?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const current = new Map<Ref<Unit>, number>();
        const due: Ref<Unit>[] = [];

        for (const unit of candidates(battle, self, p.range)) {
            const target = ref(unit);
            const next = active.state.next.get(target) ?? battle.tick;
            if (battle.tick >= next) {
                due.push(target);
            }

            current.set(target, battle.tick >= next ? battle.tick + s.interval : next);
        }

        battle = skills.setActivationState(battle, ref(active), { next: current });

        for (const target of due) {
            if (
                host.get(battle)?.lifecycle !== "ACTIVE" ||
                ref(active).get(battle)?.lifecycle !== "ACTIVE"
            ) {
                break;
            }
            if (target.get(battle)?.lifecycle === "ACTIVE") {
                battle = slow(battle, host, target, p.slowTicks);
            }
        }

        return battle;
    };

    return {
        ...base,
        activation: {
            ...activation,
            initialize: () => ({
                state: { next: new Map() },
                duration: { type: "TIME", durationTicks: s.durationTicks },
            }),
            onStart(battle, host, active, skill) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                const current = ref(active).get(battle);

                return current?.lifecycle === "ACTIVE"
                    ? pulse(battle, host, current, skill)
                    : battle;
            },
            onTick: pulse,
        },
    } satisfies skills.Definition<object, Timers, Earthspirit>;
}

export function create(p: Parameters): Earthspirit["definition"] {
    const normal = attack<Earthspirit>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 57,
            releaseTicks: 18,
            minScale: 0.1,
            maxScale: 1,
        },
        select(battle, host) {
            return {
                state: battle,
                value: topK(candidates(battle, host.get(battle)!, p.range), 1, hatred(battle)).map(
                    ref,
                ),
            };
        },
        onStart: faceTarget,
        output(battle, host, shot) {
            return launch(battle, host, shot.state.targets[0], {
                attack: resolveAttack(battle, host.get(battle)!),
                ticks: p.slowTicks,
            });
        },
    });

    return {
        ...baseUnit(operatorId, { profession: "SUPPORTER", subProfession: "DECEL_BINDER" }, p),
        skill: { definition: skill(p) },
        hooks: Hooks.empty(),
        action: {
            ...actionAttributes(p.attributes.attackSpeed, p.attributes.baseAttackTime),
            definitions: [normal],
            select: (state, self) => ({
                state,
                value:
                    p.skill.type === "QUICKSAND" && self.skill.activation !== null
                        ? []
                        : [normal.id],
            }),
        },
    } satisfies Earthspirit["definition"];
}
