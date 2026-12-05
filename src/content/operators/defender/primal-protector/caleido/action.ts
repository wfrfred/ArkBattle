import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as ep from "../../../../../core/battle/resource/ep/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import type { Execution } from "../../../../../core/unit/capability/action/index.js";
import { hasElemental } from "../../../../../core/unit/capability/elemental/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { ref } from "../../../../../core/unit/index.js";
import { createPrepared, faceTarget, type State } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import type { AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { normalAttack } from "../../../../common/output.js";
import { hasNormalMeleeTarget } from "../../../common/targeting.js";
import { selectTarget, selectTargets } from "../action.js";
import type { Parameters } from "./parameters.js";
import { createSkill } from "./skill.js";
import type { Caleido } from "./unit.js";

const timing: AttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 0,
    durationTicks: 46,
    releaseTicks: 13,
    minScale: 0.1,
    maxScale: 1,
};
const s2BeginTicks = 15;

function strike(
    battle: BattleState,
    host: Ref<Caleido>,
    self: Execution<State>,
    scale: number,
    maniaRatio: number,
) {
    const execution = ref(self);

    for (const target of self.state.targets) {
        const source = host.get(battle);
        if (execution.get(battle)?.lifecycle !== "ACTIVE" || source?.lifecycle !== "ACTIVE") {
            break;
        }

        const receiver = target.get(battle);
        if (maniaRatio !== 0 && receiver?.lifecycle === "ACTIVE" && hasElemental(receiver)) {
            const request: ep.Request = {
                source: host,
                target: ref(receiver),
                attackType: "NONE",
                applyWay: "NONE",
                nature: "DAMAGE",
                parameters: { type: "MANIA", power: resolveAttack(battle, source) * maniaRatio },
            };
            // The attack's active Buff applies EP on installation before its principal HP damage.
            battle = ep.applyDamage(request, ep.calculateDamage(battle, request, null), null).state;

            if (
                execution.get(battle)?.lifecycle !== "ACTIVE" ||
                host.get(battle)?.lifecycle !== "ACTIVE"
            ) {
                break;
            }
        }

        battle = normalAttack(battle, host, target, "MELEE", "PHYSICAL", scale).state;
    }

    return battle;
}

export function createAttack({ skill }: Parameters) {
    const slot = {
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" as const },
        applyWay: "MELEE" as const,
        initialize: (battle: BattleState) => ({ state: battle, value: {} }),
    };

    if (skill.type === "S1") {
        return replacement.create<object, object, Caleido>({
            ...slot,
            skill,
            normal: {
                prepare: (battle, host) => ({
                    state: battle,
                    value: { targets: selectTarget(battle, host.get(battle)!), timing, data: {} },
                }),
                onStart: faceTarget,
                output: (battle, host, self) => strike(battle, host, self, 1, 0),
            },
            enhanced: {
                hasTarget: (battle, unit) => hasNormalMeleeTarget(battle, unit, unit.range.tiles),
                prepare: (battle, host) => ({
                    state: battle,
                    value: { targets: selectTargets(battle, host.get(battle)!), timing, data: {} },
                }),
                onStart: faceTarget,
                output: (battle, host, self) =>
                    strike(battle, host, self, skill.attackScale, skill.maniaRatio),
            },
        });
    }

    const action = createPrepared<object, { readonly maniaRatio: number }, Caleido>({
        ...slot,
        onStart: faceTarget,
        prepare(battle, host) {
            const self = host.get(battle)!;
            const activation = self.skill.activation;
            const active = activation?.lifecycle === "ACTIVE";
            if (active && battle.tick < activation.startedAtTick + s2BeginTicks) {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    targets: active ? selectTargets(battle, self) : selectTarget(battle, self),
                    timing,
                    data: { maniaRatio: active ? skill.maniaRatio : 0 },
                },
            };
        },
        output: (battle, host, self) => strike(battle, host, self, 1, self.state.data.maniaRatio),
    });

    return { action, skill: createSkill(skill, action) };
}
