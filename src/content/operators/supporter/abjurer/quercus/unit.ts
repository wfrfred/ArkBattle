import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as healing from "../../../../../core/battle/resource/hp/healing/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/control.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasLayer } from "../../../../../core/unit/capability/layer/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { hasTargetable } from "../../../../../core/unit/capability/targetable/capability.js";
import { hpRatio } from "../../../../../core/unit/capability/vitality/index.js";
import { all, entered, update } from "../../../../../core/unit/index.js";
import { create as attack, faceTarget } from "../../../../common/actions/attack.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { normalDamage } from "../../../../common/output.js";
import { createBolt } from "../../../../common/projectiles/bolt.js";
import { hatred, rangeDamageCandidates } from "../../../../common/targeting.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { operatorId, type Parameters } from "./parameters.js";
import { aura } from "./talent.js";

export type Quercus = Operator &
    actions.ActionCapability<Quercus> &
    skills.SkillCapability<Quercus>;

function range(source: Quercus) {
    return source.occupancy.direction === null
        ? []
        : fromTiles(source.range.tiles, source.occupancy.direction);
}

function damageTargets(battle: BattleState, source: Quercus) {
    return topK(
        rangeDamageCandidates(battle, source, {
            origin: source.position,
            range: range(source),
            layers: ["GROUND", "AIR"],
            categories: ["DEFAULT"],
        }),
        1,
        hatred(battle),
    ).map(ref);
}
function healTargets(battle: BattleState, source: Quercus) {
    const compare = hatred(battle);

    return topK(
        all(battle)
            .filter(hasTargetable)
            .filter(targeting.healing(source)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(hasLayer)
            .filter(targeting.inRange(source.position, range(source))),
        1,
        (left, right) => hpRatio(left) - hpRatio(right) || compare(left, right),
    ).map(ref);
}

const bolt = createBolt<Quercus, { readonly power: number }>(
    "projectile_quercu",
    10,
    (battle, host, target, snapshot) => {
        const source = host.get(battle);

        return normalDamage(battle, {
            source: source === undefined ? null : host,
            killer: source === undefined ? null : host,
            target,
            applyWay: "RANGED",
            type: "ARTS",
            power: source === undefined ? snapshot.power : offense.resolveAttack(battle, source),
        }).state;
    },
);
const heal = createBolt<
    Quercus,
    { readonly power: number; readonly multiplier: number; readonly sp: number }
>("projectile_quercu_heal", 5, (battle, host, target, snapshot) => {
    const source = host.get(battle);
    const request = {
        source: source === undefined ? null : host,
        target,
        parameters: {
            power: source === undefined ? snapshot.power : offense.resolveAttack(battle, source),
            multiplier: snapshot.multiplier,
        },
    };
    const result = healing.applyHealing(
        request,
        healing.calculateHealing(battle, request, null),
        null,
    );
    const recipient = target.get(result.state);

    return snapshot.sp !== 0 &&
        result.value.type === "APPLIED" &&
        recipient !== undefined &&
        skills.hasSkill(recipient)
        ? skills.recover(result.state, ref(recipient), "EXTERNAL", snapshot.sp).state
        : result.state;
});

export function create(parameters: Parameters): Quercus["definition"] {
    const s = parameters.skill;
    const normal = attack<Quercus>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 50,
            releaseTicks: 27,
            minScale: 0.1,
            maxScale: 1,
        },
        select: (battle, host) => ({
            state: battle,
            value: damageTargets(battle, host.get(battle)!),
        }),
        onStart: faceTarget,
        output: (battle, host, self) =>
            bolt(battle, host, self.state.targets[0], {
                power: offense.resolveAttack(battle, host.get(battle)!),
            }),
    });
    const restore = attack<Quercus>({
        id: "normal-heal",
        tags: [ATTACK_BEHAVIOR],
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 50,
            releaseTicks: s.type === "S1" ? 13 : 25,
            minScale: 0.1,
            maxScale: 1,
        },
        select: (battle, host) => ({
            state: battle,
            value: healTargets(battle, host.get(battle)!),
        }),
        onStart: faceTarget,
        output: (battle, host, self) =>
            heal(battle, host, self.state.targets[0], {
                power: offense.resolveAttack(battle, host.get(battle)!),
                multiplier: parameters.healScale,
                sp: s.type === "S2" ? s.spGain : 0,
            }),
    });
    const clear = (battle: BattleState, host: Ref<Quercus>, definition: { readonly id: string }) =>
        actions.clearCooldown(battle, ref(host.get(battle)!.action.actions.get(definition.id)!));
    const skill: skills.Definition<object, object, Quercus> = {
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
                      operations: {
                          STOP: (battle, _host, active) => skills.finish(battle, ref(active)),
                      },
                  }
                : {}),
            onStart(battle, host) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                battle =
                    s.type === "S1"
                        ? update(
                              battle,
                              host,
                              offense.setAttackContribution({
                                  id: s.id,
                                  group: null,
                                  value: [modifier({ multiplier: s.attack })],
                              }),
                          )
                        : update(
                              battle,
                              host,
                              actions.setSpeedContribution({
                                  id: s.id,
                                  group: null,
                                  value: [modifier({ addition: s.speed })],
                              }),
                          );

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? clear(battle, host, restore)
                    : battle;
            },
            onEnd(battle, host) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                battle =
                    s.type === "S1"
                        ? update(battle, host, offense.removeAttackContribution(s.id))
                        : update(battle, host, actions.removeSpeedContribution(s.id));

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? clear(battle, host, normal)
                    : battle;
            },
        },
    };
    const talent = parameters.shelter === null ? null : aura(parameters.shelter);

    return {
        ...baseUnit(operatorId, { profession: "SUPPORTER", subProfession: "ABJURER" }, parameters),
        action: {
            ...actionAttributes(
                parameters.attributes.attackSpeed,
                parameters.attributes.baseAttackTime,
            ),
            definitions: [normal, restore],
            select: (battle, self) => ({
                state: battle,
                value: self.skill.activation === null ? [normal.id] : [restore.id],
            }),
        },
        skill: { definition: skill },
        hooks:
            talent === null
                ? Hooks.empty()
                : Hooks.empty().set(entered, {
                      id: "quercus/talent",
                      priority: 0,
                      invoke(battle, host) {
                          const source = ref(host);

                          return {
                              state: install(battle, source, talent, {
                                  source,
                                  scopes: [],
                                  enabled: true,
                                  expiration: { type: "INFINITE" },
                              }).state,
                              value: undefined,
                          };
                      },
                  }),
    };
}
