import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { createPrepared, faceTarget, resetAttack } from "../../../../common/actions/attack.js";
import { reportAction } from "../../../../common/actions/event.js";
import * as startup from "../../../../common/actions/startup.js";
import { healDirectly, type receive } from "../healing.js";
import { orderedTargets } from "../targeting.js";
import { createField } from "./field.js";
import type { Parameters } from "./parameters.js";
import type { Eyjafjalla } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

export const closingId = "eyjafjalla-the-hvit-aska/skill-end";

interface Round {
    readonly healed: readonly Ref<Unit>[];
}

function createEchoes(skill: Skill, ratio: number, direct: typeof receive) {
    return createPrepared<object, Round, Eyjafjalla>({
        id: "eyjafjalla-the-hvit-aska/echoes",
        normalAttack: true,
        applyWay: "NONE",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            return {
                state: battle,
                value: {
                    targets: orderedTargets(battle, host.get(battle)!, null, false).slice(0, 1),
                    data: { healed: [] },
                    hitType: null,
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 85,
                        minScale: 0.1,
                        maxScale: 1,
                        triggers: [
                            { type: "RELEASE", offsetTicks: 8 },
                            { type: "OUTPUT", offsetTicks: 14 },
                            { type: "OUTPUT", offsetTicks: 20 },
                            { type: "OUTPUT", offsetTicks: 26 },
                            { type: "OUTPUT", offsetTicks: 32 },
                        ],
                    },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const source = host.get(battle)!;
            const candidates = orderedTargets(battle, source, null, false);
            const { round } = self.state;
            const { healed } = round.data;
            const target =
                candidates.find((candidate) => !healed.includes(candidate)) ?? candidates[0];
            if (!target) {
                return battle;
            }

            battle = actions.setExecutionState(battle, ref(self), {
                ...self.state,
                round: { ...round, data: { healed: [...healed, target] } },
            });

            return healDirectly(
                battle,
                host,
                ref(self),
                target,
                {
                    attack: resolveAttack(battle, source),
                    scale: skill.healScale,
                    ratio,
                },
                direct,
            );
        },
    });
}

export function createS3(skill: Skill, parameters: Parameters, direct: typeof receive) {
    const opening = startup.create("eyjafjalla-the-hvit-aska/skill-startup", 12);
    const attack = createEchoes(skill, parameters.ratio, direct);
    const global = createField(parameters.ash!, parameters.injurySpeed, skill.talentScale);
    const closing: actions.Definition<object, { readonly field: Ref<effects.Effect> }, Eyjafjalla> =
        {
            id: closingId,
            normalAttack: false,
            period: { type: "FIXED", ticks: 0 },
            applyWay: "NONE",
            initialize: (battle) => ({ state: battle, value: {} }),
            prepare(battle, host) {
                const field = effects
                    .forHost(battle, host)
                    .find((e) => e.definition === global && e.lifecycle === "ACTIVE");

                return { state: battle, value: field ? { field: ref(field) } : null };
            },
            onStart: (battle, _host, self) => reportAction(battle, self),
            onTick: (battle, _host, self) =>
                battle.tick >= self.startedAtTick + 10 ? actions.finish(battle, ref(self)) : battle,
            onEnd: (battle, _host, self, _action, end) =>
                end.type === "FINISHED" ? effects.remove(battle, self.state.field) : battle,
        };
    const definition: Definition<object, object, Eyjafjalla> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            accepts: (battle, host) =>
                !effects.forHost(battle, host).some((e) => e.definition === global),
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, active) {
                battle = resetAttack(battle, host, attack);

                if (ref(active).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                return effects.install(battle, host, global, {
                    source: host,
                    scopes: [],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                }).state;
            },
            onEnd(battle, host, _active, _skill, end) {
                battle = resetAttack(battle, host, "normal-heal");
                const unit = host.get(battle);
                if (unit?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const field = effects.forHost(battle, host).find((e) => e.definition === global);
                if (!field) {
                    return battle;
                }
                if (end.type !== "FINISHED") {
                    return effects.remove(battle, ref(field));
                }

                battle = effects.setExpiration(battle, ref(field), {
                    type: "DEADLINE",
                    tick: battle.tick + secondsToTicks(0.5),
                });

                return actions.start(battle, ref(unit.action.actions.get(closing)!)).state;
            },
        },
    };

    const select: NonNullable<Eyjafjalla["definition"]["action"]["select"]> = (battle, self) => {
        if (self.skill.activation?.lifecycle === "ACTIVE") {
            return { state: battle, value: [attack.id] };
        }

        const ending = effects.forHost(battle, ref(self)).some((e) => e.definition === global);

        return { state: battle, value: ending ? [] : ["normal-heal"] };
    };

    return { skill: definition, attack, opening, closing, select };
}
