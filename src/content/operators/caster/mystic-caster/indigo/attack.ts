import type { State as BattleState } from "../../../../../core/battle/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR, isBound } from "../../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasVitality, isAlive } from "../../../../../core/unit/capability/vitality/index.js";
import { create as createAttack, faceTarget } from "../../../../common/actions/attack.js";
import type * as timing from "../../../../common/actions/attack.js";
import { hatred } from "../../../../common/targeting.js";
import { attackBolt, candidates, type Control } from "../../attack.js";
import { chargeAction } from "../charge.js";
import type { Parameters } from "./parameters.js";
import type { Indigo } from "./unit.js";

import { control } from "./talent.js";

function createTargets(talent: Parameters["talent"]) {
    return talent === null
        ? (battle: BattleState, unit: Indigo) => candidates(battle, unit, unit.range.tiles)
        : (battle: BattleState, unit: Indigo) =>
              candidates(battle, unit, unit.range.tiles).filter(
                  (target) => !isBound(battle, ref(target)),
              );
}

export interface Mode {
    readonly launch: ReturnType<typeof attackBolt>;
    readonly multiplier: number;
    readonly control: Control | null;
    readonly timing: (charging: boolean) => timing.SingleAttackTiming;
}

const normalBolt = attackBolt("projectile_chr_indigo", 20);

export function createNormal(parameters: Parameters): Mode {
    return {
        launch: normalBolt,
        multiplier: 1,
        control: control(parameters.talent),
        timing: (charging) => ({
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 55,
            triggers: [{ type: "RELEASE", offsetTicks: charging ? 35 : 25 }],
            minScale: 0.1,
            maxScale: 1,
        }),
    };
}

export function createAttacks(parameters: Parameters, mode: (unit: Indigo) => Mode) {
    const targets = createTargets(parameters.talent);
    const charge = chargeAction<Indigo>(
        "indigo/charge",
        parameters.maxEnergy,
        (battle, unit) => targets(battle, unit).some(() => true),
        (unit) => mode(unit).timing(true),
    );
    const attack = createAttack<Indigo>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing: (battle, host) => mode(host.get(battle)!).timing(false),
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
            const target = self.state.round.targets[0];
            const receiver = target.get(battle);
            if (receiver?.lifecycle !== "ACTIVE" || !hasVitality(receiver) || !isAlive(receiver)) {
                return battle;
            }

            const stored = unit.action.actions.get(charge)!;
            const { energy } = stored.state;
            const { launch, multiplier, control } = mode(unit);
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
