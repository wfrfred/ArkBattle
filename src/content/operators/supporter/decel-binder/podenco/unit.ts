import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as healing from "../../../../../core/battle/resource/hp/healing/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import * as modifier from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import { ATTACK_BEHAVIOR, sluggish } from "../../../../../core/effects/control.js";
import type { WorldPosition } from "../../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasLayer } from "../../../../../core/unit/capability/layer/index.js";
import {
    removeAttackContribution,
    resolveAttack,
    setAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { hasTargetable } from "../../../../../core/unit/capability/targetable/capability.js";
import { hpRatio } from "../../../../../core/unit/capability/vitality/index.js";
import { all, update } from "../../../../../core/unit/index.js";
import {
    create as attack,
    createWithState,
    faceTarget,
} from "../../../../common/actions/attack.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { normalDamage } from "../../../../common/output.js";
import { createBolt } from "../../../../common/projectiles/bolt.js";
import { hatred, rangeDamageCandidates } from "../../../../common/targeting.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { operatorId, type Parameters } from "./parameters.js";
import { spores } from "./spores.js";
import { hooks } from "./talent.js";

export type Podenco = Operator &
    actions.ActionCapability<Podenco> &
    skills.SkillCapability<Podenco>;

function range(source: Podenco, parameters: Parameters) {
    return source.occupancy.direction === null
        ? []
        : fromTiles(parameters.range, source.occupancy.direction);
}
function damageTargets(battle: BattleState, source: Podenco, parameters: Parameters) {
    return topK(
        rangeDamageCandidates(battle, source, {
            origin: source.position,
            range: range(source, parameters),
            layers: ["GROUND", "AIR"],
            categories: ["DEFAULT"],
        }),
        1,
        hatred(battle),
    ).map(ref);
}
function healTargets(battle: BattleState, source: Podenco, parameters: Parameters) {
    const candidates = all(battle)
        .filter(hasTargetable)
        .filter(targeting.healing(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(hasLayer)
        .filter(targeting.inRange(source.position, range(source, parameters)));

    const compare = hatred(battle);

    return topK(candidates, 1, (a, b) => hpRatio(a) - hpRatio(b) || compare(a, b)).map(ref);
}

interface Snapshot {
    readonly power: number;
    readonly slowTicks: number;
}

const bolt = createBolt<Podenco, Snapshot>(
    "projectile_chr_podego",
    10,
    (battle, host, target, data) => {
        battle = install(battle, target, sluggish, {
            source: host.get(battle) === undefined ? null : host,
            scopes: [],
            enabled: true,
            expiration: { type: "DEADLINE", tick: battle.tick + data.slowTicks },
        }).state;

        const source = host.get(battle);
        const identity = source === undefined ? null : host;

        return normalDamage(battle, {
            source: identity,
            killer: identity,
            target,
            type: "ARTS",
            applyWay: "RANGED",
            power: source === undefined ? data.power : resolveAttack(battle, source),
        }).state;
    },
);
const heal = createBolt<Podenco, { readonly power: number }>(
    "projectile_chr_podego_s1",
    5,
    (battle, host, target, data) => {
        const source = host.get(battle);
        const request = {
            source: source === undefined ? null : host,
            target,
            parameters: {
                power: source === undefined ? data.power : resolveAttack(battle, source),
                multiplier: 1,
            },
        };

        return healing.applyHealing(request, healing.calculateHealing(battle, request, null), null)
            .state;
    },
);

function createCast(parameters: Parameters, s: Extract<Parameters["skill"], { type: "S2" }>) {
    const launch = spores(s);
    const cast = createWithState<object, { position: WorldPosition | null }, Podenco>({
        id: "cast-spores",
        tags: [],
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 33,
            releaseTicks: 21,
            minScale: 0.1,
            maxScale: 1,
        },
        initialize: (state) => ({ state, value: {} }),
        prepare: (state) => ({ state, value: { position: null } }),
        select: (battle, host) => ({
            state: battle,
            value: damageTargets(battle, host.get(battle)!, parameters),
        }),
        onStart: faceTarget,
        output(battle, host, self) {
            const target = self.state.targets[0];
            const position = target.get(battle)?.position ?? self.state.data.position;

            return position === null ? battle : launch(battle, host, target, position);
        },
        onEnd(battle, host, _self, _action, end) {
            const active = host.get(battle)?.skill.activation;

            if (active?.lifecycle !== "ACTIVE") {
                return battle;
            }

            return end.type === "FINISHED"
                ? skills.finish(battle, ref(active))
                : skills.cancel(battle, ref(active), end.reason);
        },
    });

    const action: typeof cast = {
        ...cast,
        prepare(battle, host, self) {
            const selected = cast.prepare(battle, host, self);
            if (selected.value === null) {
                return selected;
            }

            const position = selected.value.targets[0].get(selected.state)?.position;

            return {
                state: selected.state,
                value:
                    position === undefined
                        ? null
                        : {
                              ...selected.value,
                              data: { position },
                          },
            };
        },
    };

    return action;
}

export function create(parameters: Parameters) {
    const s = parameters.skill;
    const normal = attack<Podenco>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 30,
            releaseTicks: 12,
            minScale: 0.1,
            maxScale: 1,
        },
        select: (battle, host) => ({
            state: battle,
            value: damageTargets(battle, host.get(battle)!, parameters),
        }),
        onStart: faceTarget,
        output: (battle, host, shot) =>
            bolt(battle, host, shot.state.targets[0], {
                power: resolveAttack(battle, host.get(battle)!),
                slowTicks: parameters.slowTicks,
            }),
    });
    const restore = attack<Podenco>({
        id: "normal-heal",
        tags: [ATTACK_BEHAVIOR],
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 33,
            releaseTicks: 21,
            minScale: 0.1,
            maxScale: 1,
        },
        select: (battle, host) => ({
            state: battle,
            value: healTargets(battle, host.get(battle)!, parameters),
        }),
        onStart: faceTarget,
        output: (battle, host, shot) =>
            heal(battle, host, shot.state.targets[0], {
                power: resolveAttack(battle, host.get(battle)!),
            }),
    });
    const cast = s.type === "S2" ? createCast(parameters, s) : null;
    const base = {
        id: s.id,
        sp: s.sp,
        initialize: (state: BattleState) => ({ state, value: {} }),
    };
    const activation = {
        trigger: s.trigger,
        cost: s.cost,
        requirement: s.cost,
        ignoreRestrictions: [],
    };
    const clear = (battle: BattleState, host: Ref<Podenco>, definition: { readonly id: string }) =>
        actions.clearCooldown(battle, ref(host.get(battle)!.action.actions.get(definition.id)!));

    const skill: skills.Definition<object, object, Podenco> =
        s.type === "S1"
            ? {
                  ...base,
                  activation: {
                      ...activation,
                      initialize: () => ({
                          state: {},
                          duration: { type: "TIME", durationTicks: s.durationTicks },
                      }),
                      onStart(battle, host) {
                          battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                          battle = update(
                              battle,
                              host,
                              setAttackContribution({
                                  id: s.id,
                                  group: null,
                                  value: [modifier.create({ multiplier: s.attackBonus })],
                              }),
                          );

                          return clear(battle, host, restore);
                      },
                      onEnd(battle, host) {
                          battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                          battle = update(battle, host, removeAttackContribution(s.id));

                          return clear(battle, host, normal);
                      },
                  },
              }
            : {
                  ...base,
                  activation: {
                      ...activation,
                      accepts: (battle, host) =>
                          damageTargets(battle, host.get(battle)!, parameters).length > 0,
                      initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
                      onStart(battle, host, active) {
                          battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                          const unit = host.get(battle);
                          if (
                              unit?.lifecycle !== "ACTIVE" ||
                              ref(active).get(battle)?.lifecycle !== "ACTIVE"
                          ) {
                              return battle;
                          }

                          const started = actions.start(
                              battle,
                              ref(unit.action.actions.get(cast!)!),
                          );

                          return started.value === null
                              ? skills.cancel(started.state, ref(active), "INTERRUPTED")
                              : started.state;
                      },
                      onEnd(battle, host) {
                          const action = host.get(battle)?.action.actions.get(cast!);

                          return action?.execution?.lifecycle === "ACTIVE"
                              ? actions.cancel(battle, ref(action.execution), "INTERRUPTED")
                              : battle;
                      },
                  },
              };

    return {
        ...baseUnit(
            operatorId,
            { profession: "SUPPORTER", subProfession: "DECEL_BINDER" },
            parameters,
        ),
        skill: { definition: skill },
        hooks: hooks(parameters),
        action: {
            ...actionAttributes(
                parameters.attributes.attackSpeed,
                parameters.attributes.baseAttackTime,
            ),
            definitions: cast === null ? [normal, restore] : [normal, cast],
            select(battle, self) {
                if (self.skill.activation === null) {
                    return { state: battle, value: [normal.id] };
                }

                return { state: battle, value: s.type === "S1" ? [restore.id] : [] };
            },
        },
    } satisfies Podenco["definition"];
}
