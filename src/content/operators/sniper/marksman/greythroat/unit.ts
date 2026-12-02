import type { State as BattleState } from "../../../../../core/battle/index.js";
import { sourceFormula } from "../../../../../core/battle/resource/hp/damage/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { replaceIn } from "../../../../../core/common/object.js";
import { ref } from "../../../../../core/common/ref.js";
import { createRng } from "../../../../../core/common/rng.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/control.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasClassification } from "../../../../../core/unit/capability/classification/index.js";
import { hasLayer } from "../../../../../core/unit/capability/layer/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { hasRange } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { entered, tick, update } from "../../../../../core/unit/index.js";
import {
    createWithState,
    faceTarget,
    type State as AttackState,
} from "../../../../common/actions/attack.js";
import { allows } from "../../../../../core/restriction.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { normalDamage } from "../../../../common/output.js";
import { createBolt } from "../../../../common/projectiles/bolt.js";
import { hatred, rangeDamageCandidates } from "../../../../common/targeting.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Greythroat = Operator &
    actions.ActionCapability<Greythroat> &
    skills.SkillCapability<Greythroat>;

function targets(battle: BattleState, unit: Greythroat) {
    const compare = hatred(battle);

    return topK(
        rangeDamageCandidates(battle, unit, {
            origin: unit.position,
            range:
                unit.occupancy.direction === null
                    ? []
                    : fromTiles(unit.range.tiles, unit.occupancy.direction),
            layers: ["AIR", "GROUND"],
            categories: ["DEFAULT"],
        }),
        1,
        (a, b) => Number(b.layer.type === "AIR") - Number(a.layer.type === "AIR") || compare(a, b),
    ).map(ref);
}

interface Session {
    readonly inSession: boolean;
}

interface Volley {
    readonly starting: boolean;
    readonly offsets: readonly number[];
    readonly next: number;
    readonly activation: skills.ActivationRef | null;
    readonly scale: number;
}

const timing = {
    type: "ATTACK_SPEED",
    beginTicks: 5,
    durationTicks: 30,
    releaseTicks: 2,
    minScale: 0.1,
    maxScale: 1,
} as const;
const launch = createBolt<Greythroat, { readonly power: number; readonly scale: number }>(
    "projectile_swllow",
    10,
    (battle, host, target, snapshot) => {
        const source = host.get(battle);

        return normalDamage(battle, {
            source: source === undefined ? null : host,
            killer: source === undefined ? null : host,
            target,
            applyWay: "RANGED",
            type: "PHYSICAL",
            power: source === undefined ? snapshot.power : offense.resolveAttack(battle, source),
            multiplier: snapshot.scale,
        }).state;
    },
);

function createAttack(s: Parameters["skill"]) {
    const attack = createWithState<Session, Volley, Greythroat>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing: (_state, _host, action) =>
            action.state.inSession ? { ...timing, beginTicks: 0 } : timing,
        initialize: (state) => ({ state, value: { inSession: false } }),
        prepare: (state) => ({
            state,
            value: { starting: true, offsets: [], next: 0, activation: null, scale: 1 },
        }),
        select: (state, host) => ({ state, value: targets(state, host.get(state)!) }),
        onStart(state, host, self, action) {
            state = actions.setState(state, action, { inSession: true });
            const unit = host.get(state)!;
            const activation =
                s.type === "S1"
                    ? skills.activate(state, ref(unit.skill), null)
                    : { state, value: null };
            state = activation.state;
            const current = ref(self).get(state);
            const source = host.get(state);
            if (current?.lifecycle !== "ACTIVE" || source?.lifecycle !== "ACTIVE") {
                return activation.value === null ? state : skills.finish(state, activation.value);
            }

            const triple = s.type === "S2" && source.skill.activation !== null;
            const offsets = triple ? [5, 10] : [];
            if (activation.value !== null) {
                offsets.push(6);
            }

            state = actions.setExecutionState(state, ref(current), {
                ...current.state,
                data: {
                    starting: false,
                    offsets,
                    next: 0,
                    activation: activation.value,
                    scale: s.type === "S1" && activation.value !== null ? s.scale : 1,
                },
            });

            return faceTarget(state, host, current);
        },
        output(state, host, self) {
            return launch(state, host, self.state.targets[0], {
                power: offense.resolveAttack(state, host.get(state)!),
                scale: self.state.data.scale,
            });
        },
        onEnd(state, _host, self, action, end) {
            if (end.type === "CANCELLED") {
                state = actions.setState(state, action, { inSession: false });
            }

            return self.state.data.activation === null
                ? state
                : skills.finish(state, self.state.data.activation);
        },
    });
    const definition: typeof attack = {
        ...attack,
        onTick(state, host, self, action) {
            state = attack.onTick(state, host, self, action);
            const reference = ref(self);

            // The remaining animation release events belong to the same attack,
            // so ACTION SP is recovered only once via the first release hook.
            for (;;) {
                const current = reference.get(state);
                const source = host.get(state);
                if (
                    current?.lifecycle !== "ACTIVE" ||
                    source?.lifecycle !== "ACTIVE" ||
                    !current.state.released
                ) {
                    return state;
                }

                const { offsets, next, scale } = current.state.data;
                const offset = offsets[next];
                const at = current.state.timing.releaseAtTick;
                if (
                    offset === undefined ||
                    at === null ||
                    state.tick <
                        at +
                            (offset * current.state.timing.durationTicks) /
                                (current.state.timing.definition.type === "ATTACK_SPEED"
                                    ? current.state.timing.definition.beginTicks +
                                      current.state.timing.definition.durationTicks
                                    : 30)
                ) {
                    return state;
                }

                const progress: AttackState<Volley> = {
                    ...current.state,
                    data: { ...current.state.data, next: next + 1 },
                };
                state = actions.setExecutionState(state, reference, progress);
                state = launch(state, host, current.state.targets[0], {
                    power: offense.resolveAttack(state, source),
                    scale,
                });
            }
        },
    };

    return definition;
}

export function create(parameters: Parameters): Greythroat["definition"] {
    const { skill: s, talent, groundSpeed } = parameters;
    const attack = createAttack(s);
    const skill: skills.Definition<object, object, Greythroat> = {
        id: s.id,
        sp: s.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: s.trigger,
            cost: s.cost,
            requirement: s.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration:
                    s.type === "S1"
                        ? { type: "INFINITE" }
                        : { type: "TIME", durationTicks: s.durationTicks },
            }),
            ...(s.type === "S1"
                ? {
                      accepts: (battle, host) =>
                          host.get(battle)?.action.actions.get(attack)?.execution?.state.data
                              .starting === true,
                  }
                : {
                      onStart(battle, host) {
                          battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                          battle = update(
                              battle,
                              host,
                              offense.setAttackContribution({
                                  id: s.id,
                                  group: null,
                                  value: [modifier({ multiplier: s.attack })],
                              }),
                          );
                          const current = host.get(battle);
                          if (current?.lifecycle !== "ACTIVE") {
                              return battle;
                          }

                          const normal = ref(current.action.actions.get(attack)!);
                          battle = actions.setState(battle, normal, { inSession: false });

                          return actions.clearCooldown(battle, normal);
                      },
                      onEnd(battle, host) {
                          battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                          battle = update(battle, host, offense.removeAttackContribution(s.id));
                          const current = host.get(battle);
                          if (current?.lifecycle !== "ACTIVE") {
                              return battle;
                          }

                          const normal = ref(current.action.actions.get(attack)!);
                          battle = actions.setState(battle, normal, { inSession: false });

                          return actions.clearCooldown(battle, normal);
                      },
                  }),
        },
    };
    let hooks = Hooks.empty();
    if (talent !== null) {
        hooks = hooks.set(entered, {
            id: "greythroat/speed",
            priority: 0,
            invoke: (battle, unit) => ({
                state: actions.hasAction(unit)
                    ? update(
                          battle,
                          ref(unit),
                          actions.setSpeedContribution({
                              id: "greythroat/speed",
                              group: null,
                              value: [modifier({ addition: talent.speed })],
                          }),
                      )
                    : battle,
                value: undefined,
            }),
        });

        if (talent.chance > 0) {
            hooks = hooks.set(sourceFormula, {
                id: "greythroat/critical",
                priority: 0,
                invoke(battle, _context, parameters) {
                    const rng = createRng(battle.execution.rngState);
                    const critical = rng.chance(talent.chance);

                    return {
                        state: replaceIn(battle, ["execution", "rngState"], rng.state()),
                        value: critical
                            ? {
                                  ...parameters,
                                  attack: {
                                      ...parameters.attack,
                                      multiplier: parameters.attack.multiplier * talent.scale,
                                  },
                              }
                            : parameters,
                    };
                },
            });
        }
    }
    if (groundSpeed !== 0) {
        hooks = hooks.set(tick, {
            id: "greythroat/ground-speed",
            priority: 0,
            invoke(battle, unit) {
                if (
                    !hasClassification(unit) ||
                    !hasLayer(unit) ||
                    !hasRange(unit) ||
                    !hasOccupancy(unit) ||
                    !actions.hasAction(unit) ||
                    unit.occupancy.direction === null
                ) {
                    return { state: battle, value: undefined };
                }

                const enabled = rangeDamageCandidates(battle, unit, {
                    origin: unit.position,
                    range: fromTiles(unit.range.tiles, unit.occupancy.direction),
                    layers: ["GROUND"],
                    categories: ["DEFAULT"],
                }).some(() => true);
                const id = "greythroat/ground-speed";
                const present = unit.action.speed.contributions.some((entry) => entry.id === id);

                return {
                    state:
                        present === enabled
                            ? battle
                            : update(
                                  battle,
                                  ref(unit),
                                  enabled
                                      ? actions.setSpeedContribution({
                                            id,
                                            group: null,
                                            value: [modifier({ addition: groundSpeed })],
                                        })
                                      : actions.removeSpeedContribution(id),
                              ),
                    value: undefined,
                };
            },
        });
    }

    return {
        ...baseUnit(operatorId, { profession: "SNIPER", subProfession: "MARKSMAN" }, parameters),
        action: {
            ...actionAttributes(
                parameters.attributes.attackSpeed,
                parameters.attributes.baseAttackTime,
            ),
            definitions: [attack],
            select(battle, self) {
                const current = self.action.actions.get(attack)!;
                if (
                    targets(battle, self).length === 0 ||
                    !allows(battle, { self, definition: attack }, self.action.restrictions)
                ) {
                    if (current.execution === null && current.state.inSession) {
                        battle = actions.setState(battle, ref(current), { inSession: false });
                    }

                    return { state: battle, value: [] };
                }

                return { state: battle, value: [attack.id] };
            },
        },
        skill: { definition: skill },
        hooks,
    };
}
