import type { State as BattleState } from "../../../../../core/battle/index.js";
import { sourceFormula } from "../../../../../core/battle/resource/hp/damage/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import * as modifier from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { forHost, install, remove, type Effect } from "../../../../../core/effect/index.js";
import { ATTACK_BEHAVIOR, sluggish } from "../../../../../core/effects/control.js";
import { liftoff } from "../../../../../core/effects/liftoff.js";
import { dodge } from "../../../../../core/effects/protection.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasLayer } from "../../../../../core/unit/capability/layer/index.js";
import {
    removeAttackContribution,
    resolveAttack,
    setAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import {
    setContribution,
    hasVitality,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import { entered, update, type Unit } from "../../../../../core/unit/index.js";
import { create as attack, faceTarget } from "../../../../common/actions/attack.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { normalDamage } from "../../../../common/output.js";
import { createBolt } from "../../../../common/projectiles/bolt.js";
import { hatred, rangeDamageCandidates } from "../../../../common/targeting.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { blockedMeleeCandidates } from "../../../targeting.js";
import { operatorId, type Parameters } from "./parameters.js";

type Phase = "GROUND" | "TAKEOFF" | "FLIGHT" | "LANDING";

interface Mode {
    readonly phase: Phase;
    readonly flight: Ref<Effect> | null;
}

export type Cloudtrail = Operator &
    actions.ActionCapability<Cloudtrail> &
    skills.SkillCapability<Cloudtrail> & { readonly skill: skills.Skill<Mode> };

const mode = (self: Cloudtrail) => self.skill.state;
const modeRef = (self: Cloudtrail) => ref(self.skill);
const airborne = (battle: BattleState, host: Ref<Unit>) =>
    forHost(battle, host).some(
        (effect) => effect.definition === liftoff && effect.lifecycle === "ACTIVE",
    );
const transitionTicks = secondsToTicks(1);

function targets(battle: BattleState, self: Cloudtrail, parameters: Parameters, flight: boolean) {
    const inRange = rangeDamageCandidates(battle, self, {
        origin: self.position,
        range:
            self.occupancy.direction === null
                ? []
                : fromTiles(self.range.tiles, self.occupancy.direction),
        layers: ["GROUND", "AIR"],
        categories: ["DEFAULT"],
    });
    const blocked = blockedMeleeCandidates(battle, self)
        .filter(hasLayer)
        .filter((target) => target.targetable.category === "DEFAULT")
        .toArray();
    const blockedRefs = new Set<Ref<Unit>>(blocked.map(ref));
    const candidates = [...blocked, ...inRange.filter((target) => !blockedRefs.has(ref(target)))];
    const compareHatred = hatred(battle);
    const compare: typeof compareHatred = (a, b) =>
        Number(blockedRefs.has(ref(b))) - Number(blockedRefs.has(ref(a))) || compareHatred(a, b);

    if (flight && parameters.skill.type === "S2") {
        const { groundLimit, totalLimit } = parameters.skill;
        const ground = topK(
            candidates.filter((target) => target.layer.type === "GROUND"),
            groundLimit,
            compare,
        );
        const air = topK(
            candidates.filter((target) => target.layer.type === "AIR"),
            totalLimit,
            compare,
        );

        return topK([...ground, ...air], totalLimit, compare).map(ref);
    }

    return blocked.length > 0 ? [ref(blocked[0]!)] : topK(inRange, 1, compareHatred).map(ref);
}

interface Snapshot {
    readonly attack: number;
    readonly slowTicks: number;
}

function impact(
    battle: BattleState,
    host: Ref<Cloudtrail>,
    target: Ref<Unit & Vitality>,
    hit: Snapshot,
) {
    const receiver = target.get(battle);
    if (
        hit.slowTicks > 0 &&
        receiver?.lifecycle === "ACTIVE" &&
        hasLayer(receiver) &&
        receiver.layer.type === "AIR"
    ) {
        battle = install(battle, target, sluggish, {
            source: host.get(battle) === undefined ? null : host,
            scopes: [],
            enabled: true,
            expiration: { type: "DEADLINE", tick: battle.tick + hit.slowTicks },
        }).state;
    }

    const source = host.get(battle);
    const identity = source === undefined ? null : host;

    return normalDamage(battle, {
        source: identity,
        killer: identity,
        target,
        type: "PHYSICAL",
        applyWay: "RANGED",
        power: source === undefined ? hit.attack : resolveAttack(battle, source),
    }).state;
}

const normalBolt = createBolt("projectile_chr_ctrail", 10, impact);
const multiBolt = createBolt("projectile_chr_ctrail_s2", 10, impact);

export function create(parameters: Parameters) {
    const s = parameters.skill;
    const normal = (flight: boolean) =>
        attack<Cloudtrail>({
            id: flight ? "flight-attack" : "normal-attack",
            tags: [ATTACK_BEHAVIOR],
            period: { type: "ATTACK_SPEED" },
            applyWay: "RANGED",
            timing: {
                type: "ATTACK_SPEED",
                beginTicks: 0,
                durationTicks: 39,
                releaseTicks: 16,
                minScale: 0.1,
                maxScale: 1,
            },
            select: (battle, host) => ({
                state: battle,
                value: targets(battle, host.get(battle)!, parameters, flight),
            }),
            onStart: faceTarget,
            output(battle, host, swing) {
                const source = host.get(battle)!;
                const multi = flight && s.type === "S2";
                const hit = {
                    attack: resolveAttack(battle, source),
                    slowTicks: multi ? s.sluggishTicks : 0,
                };

                for (const target of swing.state.targets) {
                    battle = (multi ? multiBolt : normalBolt)(battle, host, target, hit);
                }

                return battle;
            },
        });
    const groundAttack = normal(false);
    const airAttack = normal(true);

    function transition(
        start: "TAKEOFF" | "LANDING",
        next: "FLIGHT" | "GROUND",
    ): actions.Definition<object, object, Cloudtrail> {
        return {
            id: start.toLowerCase(),
            tags: [],
            period: { type: "FIXED", ticks: transitionTicks },
            applyWay: "NONE",
            initialize: (state) => ({ state, value: {} }),
            prepare: (battle, host) => ({
                state: battle,
                value: mode(host.get(battle)!).phase === start ? {} : null,
            }),
            onTick: (battle, _host, self) =>
                battle.tick >= self.startedAtTick + transitionTicks
                    ? actions.finish(battle, ref(self))
                    : battle,
            onEnd(battle, host) {
                const self = host.get(battle);
                if (self?.lifecycle !== "ACTIVE" || mode(self).phase !== start) {
                    return battle;
                }

                const flight = mode(self).flight;
                battle = skills.setState(battle, modeRef(self), {
                    phase: next,
                    flight: next === "GROUND" ? null : flight,
                });
                battle = update(
                    battle,
                    host,
                    setTiles(next === "GROUND" ? self.definition.range.tiles : s.range),
                );

                if (next === "GROUND" && flight !== null) {
                    battle = remove(battle, flight, "LANDED");
                }

                const current = host.get(battle);
                if (current?.lifecycle !== "ACTIVE" || mode(current).phase !== next) {
                    return battle;
                }

                const attack = next === "GROUND" ? groundAttack : airAttack;

                return actions.clearCooldown(battle, ref(current.action.actions.get(attack)!));
            },
        };
    }

    const takeoff = transition("TAKEOFF", "FLIGHT");
    const landing = transition("LANDING", "GROUND");

    function switchMode(battle: BattleState, host: Ref<Cloudtrail>, phase: "TAKEOFF" | "LANDING") {
        const self = host.get(battle)!;
        battle = skills.setState(battle, modeRef(self), { ...mode(self), phase });
        battle = update(battle, host, setTiles(s.range));
        battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
        const current = host.get(battle);
        if (current?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const action = current.action.actions.get(phase === "TAKEOFF" ? takeoff : landing)!;

        return actions.clearCooldown(battle, ref(action));
    }

    const evade = s.type === "S1" ? dodge(s.dodge, ["PHYSICAL"]) : null;
    const skill: skills.Definition<Mode, object, Cloudtrail> = {
        id: s.id,
        sp: s.sp,
        initialize: (state) => ({ state, value: { phase: "GROUND", flight: null } }),
        activation: {
            trigger: s.trigger,
            cost: s.cost,
            requirement: s.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: s.durationTicks },
            }),
            onStart(battle, host, active) {
                battle = switchMode(battle, host, "TAKEOFF");
                const self = host.get(battle);
                if (
                    self?.lifecycle !== "ACTIVE" ||
                    ref(active).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }
                if (mode(self).flight === null) {
                    const started = install(battle, host, liftoff, {
                        source: host,
                        scopes: [],
                        enabled: true,
                        expiration: { type: "INFINITE" },
                    });
                    battle = started.state;
                    const current = host.get(battle);
                    if (
                        current?.lifecycle !== "ACTIVE" ||
                        ref(active).get(battle)?.lifecycle !== "ACTIVE" ||
                        mode(current).phase !== "TAKEOFF"
                    ) {
                        return started.value === null
                            ? battle
                            : remove(battle, started.value, "INTERRUPTED");
                    }

                    battle = skills.setState(battle, modeRef(current), {
                        phase: "TAKEOFF",
                        flight: started.value,
                    });
                }

                battle = update(
                    battle,
                    host,
                    setAttackContribution({
                        id: s.id,
                        group: null,
                        value: [modifier.create({ multiplier: s.attackBonus })],
                    }),
                );

                return evade === null
                    ? battle
                    : install(battle, host, evade, {
                          source: host,
                          scopes: [ref(active)],
                          enabled: true,
                          expiration: { type: "INFINITE" },
                      }).state;
            },
            onEnd(battle, host) {
                battle = update(battle, host, removeAttackContribution(s.id));

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? switchMode(battle, host, "LANDING")
                    : battle;
            },
        },
    };
    let hooks = Hooks.empty();
    if (parameters.groundDefense !== 0) {
        hooks = hooks.set(sourceFormula, {
            id: "cloudtrail/low-altitude-turbulence",
            priority: 0,
            invoke(battle, { request }, parametersIn) {
                return {
                    state: battle,
                    value:
                        request.source !== null && airborne(battle, request.source)
                            ? {
                                  ...parametersIn,
                                  attack: {
                                      ...parametersIn.attack,
                                      multiplier:
                                          parametersIn.attack.multiplier * parameters.airScale,
                                  },
                              }
                            : parametersIn,
                };
            },
        });
        // Defense is present only in grounded mode; liftoff keeps the unit's physical layer.
        const contribution = setContribution("defense", {
            id: "cloudtrail/low-altitude-turbulence",
            group: null,
            value: (battle, self) =>
                airborne(battle, ref(self))
                    ? []
                    : [modifier.create({ multiplier: parameters.groundDefense })],
        });
        // Unit capability initialization finishes before the entered hook.
        hooks = hooks.set(entered, {
            id: "cloudtrail/ground-defense",
            priority: 0,
            invoke: (battle, self) => ({
                state: hasVitality(self) ? update(battle, ref(self), contribution) : battle,
                value: undefined,
            }),
        });
    }

    return {
        ...baseUnit(
            operatorId,
            { profession: "SPECIALIST", subProfession: "SKYRANGER" },
            parameters,
        ),
        skill: { definition: skill },
        hooks,
        action: {
            ...actionAttributes(
                parameters.attributes.attackSpeed,
                parameters.attributes.baseAttackTime,
            ),
            definitions: [groundAttack, airAttack, takeoff, landing],
            select: (battle, self) => ({
                state: battle,
                value: [
                    {
                        GROUND: groundAttack.id,
                        TAKEOFF: takeoff.id,
                        FLIGHT: airAttack.id,
                        LANDING: landing.id,
                    }[mode(self).phase],
                ],
            }),
        },
    } satisfies Cloudtrail["definition"];
}
