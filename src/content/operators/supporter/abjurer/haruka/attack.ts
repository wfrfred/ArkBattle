import type { State } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import type { SingleAttackTiming } from "../../../../common/actions/attack.js";
import * as timed from "../../../../common/actions/timed.js";
import * as abjurer from "../action.js";
import { candidates, give } from "./bubble.js";
import type { Parameters } from "./parameters.js";
import type { Haruka } from "./unit.js";

const normal = "normal-attack",
    restore = "normal-heal",
    bubbles = "haruka/bubbles";

export function createNormal(parameters: Parameters) {
    return abjurer.createNormal(
        "projectile_chr_haruka",
        10,
        abjurer.timing(15, 1),
        parameters.attackLimit,
    );
}

export function createRestore(parameters: Parameters) {
    const skill = parameters.skill;
    const delay = secondsToTicks(0.2);
    const timing: SingleAttackTiming =
        skill.type === "S3"
            ? {
                  type: "FIXED",
                  durationTicks: delay,
                  triggers: [{ type: "RELEASE", offsetTicks: delay }],
              }
            : abjurer.timing(skill.type === "S1" ? 6 : 16, 1);

    return abjurer.createRestore(
        `projectile_chr_haruka_${skill.type.toLowerCase()}`,
        10,
        timing,
        parameters.healLimit + (skill.type === "S2" ? skill.healBonus : 0),
        parameters.healScale,
    );
}

export function createBubbles(parameters: Parameters) {
    const skill = parameters.skill;
    const skillCount = parameters.bubbleLimit + (skill.type === "S2" ? skill.bubbleBonus : 0);
    const releaseFrames = { S1: 6, S2: 16, S3: 10 };
    const skillTiming = {
        type: "SCALED",
        beginTicks: 0,
        durationTicks: skill.type === "S3" ? 30 : 48,
        minScale: 0.1,
        maxScale: 1,
        triggers: [{ type: "GIVE", offsetTicks: releaseFrames[skill.type] }],
    } as const;
    const normalTiming = {
        ...skillTiming,
        durationTicks: 48,
        triggers: [{ type: "GIVE", offsetTicks: 15 }],
    } as const;

    return timed.create<object, { targets: readonly Ref<abjurer.Target>[] }, Haruka, "GIVE">({
        id: bubbles,
        normalAttack: true,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        scalePeriod: (_battle, self) => actions.resolveAttackPeriod(self),
        prepare(battle, host) {
            const owner = host.get(battle)!;
            const active = owner.skill.activation !== null;
            const count = active ? skillCount : parameters.bubbleLimit;
            const targets = candidates(battle, owner, owner, resolveRange(owner), count, null);

            return {
                state: battle,
                value: targets.length
                    ? { round: { targets }, timing: active ? skillTiming : normalTiming }
                    : null,
            };
        },
        onStart(battle, host) {
            const owner = host.get(battle)!;
            const main = owner.action.actions.get(owner.skill.activation ? restore : normal)!;

            // ShieldOnly consumes the same opportunity without emitting an attack release.
            return main.execution === null ? actions.resetCooldown(battle, ref(main)) : battle;
        },
        onTrigger: (battle, host, self) => give(battle, host, self.state.round.targets, parameters),
    });
}

export function select(battle: State, owner: Haruka) {
    const main = owner.skill.activation ? restore : normal;
    const ready =
        actions.canStart(battle, ref(owner.action.actions.get(main)!)) &&
        !owner.action.actions.get(bubbles)!.execution;

    return { state: battle, value: ready ? [main, bubbles] : [] };
}
