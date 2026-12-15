import { sourceFormula } from "../../../../../core/battle/resource/hp/damage/index.js";
import { targetKilled } from "../../../../../core/battle/resource/hp/decrease.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { compose, ref, removeHook, setHook, update } from "../../../../../core/unit/index.js";
import { create, faceTarget, resetAttack } from "../../../../common/actions/attack.js";
import { melee } from "../../../../common/targeting.js";
import { artsOutput } from "../attack.js";
import { extension, normalTiming } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Surtr } from "./unit.js";

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normalAttackId: string,
) {
    const { id, cost, sp } = skill;
    const { bonus, clear } = extension(skill);
    const critical = "surtr/critical";
    const endCritical = compose(
        removeHook(sourceFormula, critical),
        removeHook(targetKilled, critical),
    );
    const attack = create<Surtr>({
        id: "surtr/molten-giant",
        hitType: "ARTS",
        applyWay: "MELEE",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        timing: { ...normalTiming, triggers: [{ type: "RELEASE", offsetTicks: 13 }] },
        select(battle, host) {
            const unit = host.get(battle)!;

            return { state: battle, value: melee(battle, unit, resolveRange(unit), skill.targets) };
        },
        onStart: faceTarget,
        onRelease(battle, host, self) {
            if (
                self.state.round.targets.filter((target) => canReceiveHp(battle, target)).length !==
                1
            ) {
                return battle;
            }

            const execution = ref(self);

            return update(
                battle,
                host,
                compose(
                    setHook(sourceFormula, {
                        id: critical,
                        priority: 0,
                        accepts: (battle) => execution.get(battle)?.lifecycle === "ACTIVE",
                        invoke: (battle, _context, parameters) => ({
                            state: battle,
                            value: {
                                ...parameters,
                                attack: {
                                    ...parameters.attack,
                                    multiplier: parameters.attack.multiplier * skill.scale,
                                },
                            },
                        }),
                    }),
                    setHook(targetKilled, {
                        id: critical,
                        priority: 0,
                        invoke: (battle) => ({
                            state: update(battle, host, endCritical),
                            value: undefined,
                        }),
                    }),
                ),
            );
        },
        output: artsOutput,
        onEnd: (battle, host) => update(battle, host, endCritical),
    });

    const definition = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) => resetAttack(update(battle, host, bonus), host, attack),
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, normalAttackId),
        },
    } satisfies Definition<object, object, Surtr>;

    return { attack, skill: definition };
}
