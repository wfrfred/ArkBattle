import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as modifier from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update, type Unit } from "../../../../../core/unit/index.js";
import { candidates } from "../../attack.js";
import { artsDamage } from "../../damage.js";
import { bound } from "./action.js";
import type { Parameters } from "./parameters.js";
import type { Indigo } from "./unit.js";

interface Exposure {
    readonly nextCheckTick: number;
    readonly nextDamageTick: number | null;
}

type Aura = ReadonlyMap<Ref<Unit & Vitality>, Exposure>;

type Labyrinth = Extract<Parameters["skill"], { type: "LABYRINTH" }>;

function advanceAura(
    battle: BattleState,
    host: Ref<Indigo>,
    self: skills.Activation<Aura>,
    skill: Labyrinth,
) {
    const unit = host.get(battle)!;
    const exposed = new Map<Ref<Unit & Vitality>, Exposure>();
    const due: Ref<Unit & Vitality>[] = [];

    for (const target of candidates(battle, unit, unit.range.tiles)) {
        const identity = ref(target);
        const previous = self.state.get(identity);
        let nextCheckTick = previous?.nextCheckTick ?? battle.tick + 6;
        let nextDamageTick = previous?.nextDamageTick ?? null;
        if (battle.tick >= nextCheckTick) {
            nextCheckTick += 6;
            nextDamageTick = bound(battle, identity)
                ? (nextDamageTick ?? battle.tick + skill.damageInterval)
                : null;
        }
        if (nextDamageTick !== null && battle.tick >= nextDamageTick) {
            nextDamageTick += skill.damageInterval;
            due.push(identity);
        }

        exposed.set(identity, { nextCheckTick, nextDamageTick });
    }

    battle = skills.setActivationState(battle, ref(self), exposed);

    for (const target of due) {
        const source = host.get(battle);
        if (source?.lifecycle !== "ACTIVE" || ref(self).get(battle)?.lifecycle !== "ACTIVE") {
            break;
        }
        if (target.get(battle)?.lifecycle !== "ACTIVE") {
            continue;
        }

        battle = artsDamage(battle, {
            source: host,
            target,
            attackType: "BUFF",
            applyWay: "NONE",
            hitRecovery: true,
            power: resolveAttack(battle, source),
            multiplier: skill.damageScale,
            penetration: 0,
        }).state;
    }

    return battle;
}

function switchMode(
    battle: BattleState,
    host: Ref<Indigo>,
    parameters: Parameters,
    activation: skills.ActivationRef | null,
) {
    const skill = parameters.skill;
    battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

    const current = host.get(battle);
    if (
        current === undefined ||
        (activation !== null && activation.get(battle)?.lifecycle !== "ACTIVE")
    ) {
        return battle;
    }

    const interval =
        activation !== null
            ? actions.setIntervalContribution({
                  id: skill.id,
                  group: null,
                  value: [
                      modifier.create(
                          skill.type === "LIGHTHOUSE"
                              ? { multiplier: skill.intervalScale - 1 }
                              : { finalScaler: skill.intervalScale },
                      ),
                  ],
              })
            : actions.removeIntervalContribution(skill.id);
    battle = update(
        battle,
        host,
        skill.type === "LIGHTHOUSE"
            ? compose(
                  interval,
                  setTiles(activation !== null ? skill.range : current.definition.range.tiles),
              )
            : interval,
    );
    const unit = host.get(battle);
    if (unit !== undefined) {
        for (const action of unit.action.actions.values()) {
            battle = actions.clearCooldown(battle, ref(action));
        }
    }

    return battle;
}

export function create(parameters: Parameters): skills.Definition<object, Aura, Indigo> {
    const { skill } = parameters;

    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: skill.trigger,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: new Map(),
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host, self) => switchMode(battle, host, parameters, ref(self)),
            onTick: (battle, host, self) =>
                skill.type === "LABYRINTH" ? advanceAura(battle, host, self, skill) : battle,
            onEnd: (battle, host) => switchMode(battle, host, parameters, null),
        },
    };
}
