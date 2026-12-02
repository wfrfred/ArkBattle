import type { State as BattleState } from "../../../../../core/battle/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { replaceIn } from "../../../../../core/common/object.js";
import { ref } from "../../../../../core/common/ref.js";
import { createRng } from "../../../../../core/common/rng.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/control.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { createWithState, faceTarget } from "../../../../common/actions/attack.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { hatred, rangeDamageCandidates } from "../../../../common/targeting.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { operatorId, type Parameters } from "./parameters.js";
import { launch } from "./projectile.js";

export type Meteorite = Operator &
    actions.ActionCapability<Meteorite> &
    skills.SkillCapability<Meteorite>;

function targets(battle: BattleState, unit: Meteorite, preferAir: boolean) {
    const compare = hatred(battle);

    return topK(
        rangeDamageCandidates(battle, unit, {
            origin: unit.position,
            range:
                unit.occupancy.direction === null
                    ? []
                    : fromTiles(unit.range.tiles, unit.occupancy.direction),
            layers: ["GROUND", "AIR"],
            categories: ["DEFAULT"],
        }),
        1,
        (a, b) =>
            (preferAir ? Number(b.layer.type === "AIR") - Number(a.layer.type === "AIR") : 0) ||
            compare(a, b),
    ).map(ref);
}

interface Shot {
    readonly starting: boolean;
    readonly activation: skills.ActivationRef | null;
}

export function create(parameters: Parameters): Meteorite["definition"] {
    const { skill: s, talent, penetration } = parameters;

    function sampleTalent(battle: BattleState) {
        if (talent === null) {
            return { state: battle, value: 0 };
        }

        const rng = createRng(battle.execution.rngState);
        const applies = rng.chance(talent.chance);

        return {
            state: replaceIn(battle, ["execution", "rngState"], rng.state()),
            value: applies ? talent.attack : 0,
        };
    }

    const normal = createWithState<object, Shot, Meteorite>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 29,
            releaseTicks: 8,
            minScale: 0.1,
            maxScale: 1,
        },
        initialize: (state) => ({ state, value: {} }),
        prepare: (state) => ({ state, value: { starting: true, activation: null } }),
        select: (battle, host) => ({
            state: battle,
            value: targets(battle, host.get(battle)!, false),
        }),
        onStart(battle, host, self) {
            const result =
                s.type === "S1"
                    ? skills.activate(battle, ref(host.get(battle)!.skill), null)
                    : { state: battle, value: null };
            battle = result.state;
            const current = ref(self).get(battle);
            if (current?.lifecycle !== "ACTIVE" || host.get(battle)?.lifecycle !== "ACTIVE") {
                return result.value === null ? battle : skills.finish(battle, result.value);
            }

            battle = actions.setExecutionState(battle, ref(current), {
                ...current.state,
                data: { starting: false, activation: result.value },
            });

            return faceTarget(battle, host, current);
        },
        output(battle, host, self) {
            const sampled = sampleTalent(battle);
            const enhanced = self.state.data.activation !== null && s.type === "S1";

            return launch(sampled.state, host, self.state.targets[0], {
                attackBonus: sampled.value,
                scale: enhanced ? s.scale : 1,
                radius: enhanced ? 2 : 1,
                penetration,
                debuff: null,
            });
        },
        onEnd: (battle, _host, self) =>
            self.state.data.activation === null
                ? battle
                : skills.finish(battle, self.state.data.activation),
    });
    const cast =
        s.type === "S2"
            ? createWithState<
                  object,
                  { readonly activation: skills.ActivationRef | null },
                  Meteorite
              >({
                  id: "cast-high-explosive",
                  tags: [],
                  applyWay: "RANGED",
                  period: { type: "FIXED", ticks: 0 },
                  timing: {
                      type: "ATTACK_SPEED",
                      beginTicks: 0,
                      durationTicks: 31,
                      releaseTicks: 12,
                      minScale: 0.1,
                      maxScale: 1,
                  },
                  initialize: (state) => ({ state, value: {} }),
                  prepare: (state, host) => {
                      const active = host.get(state)!.skill.activation;

                      return { state, value: { activation: active === null ? null : ref(active) } };
                  },
                  select: (state, host) => ({
                      state,
                      value: targets(state, host.get(state)!, true),
                  }),
                  onStart: faceTarget,
                  output(battle, host, self) {
                      const sampled = sampleTalent(battle);

                      return launch(sampled.state, host, self.state.targets[0], {
                          attackBonus: sampled.value,
                          scale: s.scale,
                          radius: 1,
                          penetration,
                          debuff: { defense: s.defense, ticks: s.debuffTicks },
                      });
                  },
                  onEnd(battle, _host, self, _action, end) {
                      const active = self.state.data.activation;
                      if (active === null) {
                          return battle;
                      }

                      return end.type === "FINISHED"
                          ? skills.finish(battle, active)
                          : skills.cancel(battle, active, end.reason);
                  },
              })
            : null;

    const skill: skills.Definition<object, object, Meteorite> = {
        id: s.id,
        sp: s.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: s.trigger,
            requirement: s.cost,
            cost: s.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            ...(cast === null
                ? {
                      accepts: (battle, host) =>
                          host.get(battle)?.action.actions.get(normal)?.execution?.state.data
                              .starting === true,
                  }
                : {
                      accepts: (battle, host) =>
                          targets(battle, host.get(battle)!, true).length > 0,
                      onStart(battle, host, active) {
                          battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                          const source = host.get(battle);
                          if (
                              source?.lifecycle !== "ACTIVE" ||
                              ref(active).get(battle)?.lifecycle !== "ACTIVE"
                          ) {
                              return battle;
                          }

                          const started = actions.start(
                              battle,
                              ref(source.action.actions.get(cast)!),
                          );

                          return started.value === null
                              ? skills.cancel(started.state, ref(active), "INTERRUPTED")
                              : started.state;
                      },
                      onEnd(battle, host) {
                          const unit = host.get(battle);
                          const execution = unit?.action.actions.get(cast)?.execution;
                          if (execution?.lifecycle === "ACTIVE") {
                              battle = actions.cancel(battle, ref(execution), "INTERRUPTED");
                          }

                          const current = host.get(battle);

                          return current?.lifecycle === "ACTIVE"
                              ? actions.clearCooldown(
                                    battle,
                                    ref(current.action.actions.get(normal)!),
                                )
                              : battle;
                      },
                  }),
        },
    };

    return {
        ...baseUnit(
            operatorId,
            { profession: "SNIPER", subProfession: "ARTILLERYMAN" },
            parameters,
        ),
        action: {
            ...actionAttributes(
                parameters.attributes.attackSpeed,
                parameters.attributes.baseAttackTime,
            ),
            definitions: cast === null ? [normal] : [normal, cast],
            select: (battle, self) => ({
                state: battle,
                value: cast !== null && self.skill.activation !== null ? [] : [normal.id],
            }),
        },
        skill: { definition: skill },
        hooks: Hooks.empty(),
    };
}
