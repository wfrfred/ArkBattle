import type { State as BattleState } from "../../../../core/battle/index.js";
import * as lifePoints from "../../../../core/battle/life-points.js";
import * as schedule from "../../../../core/battle/schedule/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import {
    resetCooldown,
    resolveAttackPeriod,
} from "../../../../core/unit/capability/action/index.js";
import { create, reportStart } from "../../../common/actions/timed.js";
import type { Skill } from "./parameters.js";

export function canSummon({ schedule }: BattleState, id: string) {
    const branch = schedule.definition.branches[id];

    return branch !== undefined && schedule.nextPhaseIndices[id]! < branch.phases.length;
}

export function createSummon({
    id,
    cooldownTicks,
    branch,
}: Extract<Skill, { kind: "SummonTentac" }>) {
    return create<object, object, object, "SUMMON">({
        id,
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
        scalePeriod: (_battle, unit) => resolveAttackPeriod(unit),
        initialize: (state) => ({ state, value: {} }),
        prepare: (state) => ({
            state,
            value: canSummon(state, branch)
                ? {
                      round: {},
                      timing: {
                          type: "SCALED",
                          beginTicks: 0,
                          durationTicks: 60,
                          minScale: 0.1,
                          maxScale: 1,
                          triggers: [{ type: "SUMMON", offsetTicks: 20 }],
                      },
                  }
                : null,
        }),
        onStart: reportStart,
        onTrigger: (battle) => schedule.triggerBranch(battle, branch, false),
        onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
    });
}

export function createDoom({ id, cooldownTicks, delta }: Extract<Skill, { kind: "Doom" }>) {
    return create<object, object, object, "DOOM">({
        id,
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
        scalePeriod: null,
        initialize: (state) => ({ state, value: {} }),
        prepare: (state) => ({
            state,
            value: {
                round: {},
                timing: {
                    type: "FIXED",
                    durationTicks: 134,
                    triggers: [{ type: "DOOM", offsetTicks: secondsToTicks(4) }],
                },
            },
        }),
        onStart: reportStart,
        onTrigger: (battle) => lifePoints.modify(battle, delta),
        onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
    });
}
