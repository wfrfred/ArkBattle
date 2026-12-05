import type { State as BattleState } from "../../../../../core/battle/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { forHost } from "../../../../../core/effect/index.js";
import { ATTACK_BEHAVIOR, bind } from "../../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasVitality, isAlive } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { create as createAttack, faceTarget } from "../../../../common/actions/attack.js";
import type * as timing from "../../../../common/actions/timing.js";
import { hatred } from "../../../../common/targeting.js";
import { attackBolt, candidates } from "../../attack.js";
import { chargeAction } from "../charge.js";
import type { Parameters } from "./parameters.js";
import type { Indigo } from "./unit.js";

export function bound(battle: BattleState, target: Ref<Unit>) {
    return forHost(battle, target).some(
        (effect) => effect.lifecycle === "ACTIVE" && effect.definition === bind,
    );
}

function attackTiming(active: boolean, charging: boolean): timing.SingleTiming {
    return active
        ? { type: "FIXED", windupTicks: 12, recoveryTicks: 0 }
        : {
              type: "ATTACK_SPEED",
              beginTicks: 0,
              durationTicks: 55,
              triggers: [{ type: "RELEASE", offsetTicks: charging ? 35 : 25 }],
              minScale: 0.1,
              maxScale: 1,
          };
}

function createTargets(talent: Parameters["talent"]) {
    return talent === null
        ? (battle: BattleState, unit: Indigo) => candidates(battle, unit, unit.range.tiles)
        : (battle: BattleState, unit: Indigo) =>
              candidates(battle, unit, unit.range.tiles).filter(
                  (target) => !bound(battle, ref(target)),
              );
}

const normalBolt = attackBolt("projectile_chr_indigo", 20);
const lighthouseBolt = attackBolt("projectile_chr_indigo_s1", 20);
const labyrinthBolt = attackBolt("projectile_chr_indigo_s2", 20);
const skillBolts = { S1: lighthouseBolt, S2: labyrinthBolt };

export function create(parameters: Parameters) {
    const targets = createTargets(parameters.talent);
    const charge = chargeAction<Indigo>(
        "indigo/charge",
        parameters.maxEnergy,
        (battle, unit) => targets(battle, unit).some(() => true),
        (unit) => attackTiming(unit.skill.activation !== null, true),
    );
    const talent = parameters.talent;
    const control =
        talent === null
            ? null
            : {
                  effect: bind,
                  resistable: false,
                  durationTicks: talent.durationTicks,
                  chance: talent.chance,
              };
    const skill = parameters.skill;
    const normal = { launch: normalBolt, multiplier: 1, control };
    const active = {
        launch: skillBolts[skill.type],
        multiplier: skill.type === "S1" ? skill.attackScale : 1,
        control:
            control !== null && skill.type === "S2"
                ? { ...control, chance: control.chance * skill.chanceScale }
                : control,
    };

    const attack = createAttack<Indigo>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing: (battle, host) => attackTiming(host.get(battle)!.skill.activation !== null, false),
        onStart: faceTarget,
        select(battle, host) {
            const unit = host.get(battle)!;

            return {
                state: battle,
                value: topK(targets(battle, unit), 1, hatred(battle)).map(ref),
            };
        },
        output(battle, host, self) {
            const unit = host.get(battle)!;
            const target = self.state.targets[0];
            const receiver = target.get(battle);
            if (receiver?.lifecycle !== "ACTIVE" || !hasVitality(receiver) || !isAlive(receiver)) {
                return battle;
            }

            const stored = unit.action.actions.get(charge)!;
            const { energy } = stored.state;
            const { launch, multiplier, control } =
                unit.skill.activation === null ? normal : active;
            battle = actions.setState(battle, ref(stored), { energy: 0 });

            for (let i = 0; i <= energy; i++) {
                battle = launch(battle, unit, target, multiplier, control);
            }

            return battle;
        },
    });

    return {
        definitions: [attack, charge],
        select(battle: BattleState, unit: Indigo) {
            // Both actions spend the same attack interval, including an interrupted windup.
            const busy = unit.action.actions
                .values()
                .some((a) => a.execution !== null || a.cooldown.readyAtTick > battle.tick);

            return { state: battle, value: busy ? [] : [attack.id, charge.id] };
        },
    };
}
