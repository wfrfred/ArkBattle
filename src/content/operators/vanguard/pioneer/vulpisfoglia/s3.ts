import { dp } from "../../../../../core/battle/deployment/index.js";
import { targetKilled } from "../../../../../core/battle/resource/hp/decrease.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { stun } from "../../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import { side } from "../../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange, setTiles } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { compose, ref, removeHook, setHook, update } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    resetAttack,
    roundHit,
} from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { melee } from "../../../../common/targeting.js";
import { slot, strike } from "./attack.js";
import { clearSkillCamouflage, grantSkillCamouflage } from "./camouflage.js";
import type { Parameters } from "./parameters.js";
import type { Vulpisfoglia } from "./unit.js";

interface ActivationState {
    readonly killed: boolean;
}

export function createS3(skill: Extract<Parameters["skill"], { type: "S3" }>) {
    const opening = startup.create("vulpisfoglia/s3-startup", 4);
    const speed = (ratio: number) =>
        actions.setSpeedContribution({
            id: skill.id,
            group: null,
            value: [modifier({ addition: skill.attackSpeed * ratio })],
        });
    const id = "vulpisfoglia/s3-kill";

    const action = createPrepared<object, object, Vulpisfoglia>({
        ...slot,
        id: "vulpisfoglia/s3-attack",
        prepare(battle, host) {
            const source = host.get(battle)!;
            const active = source.skill.activation;
            if (active?.lifecycle !== "ACTIVE" || active.duration.type !== "TIME") {
                return { state: battle, value: null };
            }

            const targets = melee(
                battle,
                source,
                resolveRange(source),
                Math.max(1, blocker.resolveCapacity(source.definition.blocker, source.blocker)),
            );
            if (targets.length === 0) {
                return { state: battle, value: null };
            }

            battle = update(
                battle,
                host,
                speed(Math.max(0, active.duration.endsAtTick - battle.tick) / skill.durationTicks),
            );

            return {
                state: battle,
                value: {
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 45,
                        triggers: [{ type: "RELEASE", offsetTicks: 25 }],
                        minScale: 0.1,
                        maxScale: 1,
                    },
                    targets,
                    hitType: "PHYSICAL",
                    data: {},
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const execution = ref(self);

            for (const target of self.state.round.targets) {
                if (
                    execution.get(battle)?.lifecycle !== "ACTIVE" ||
                    host.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = effects.install(battle, target, stun, {
                    source: host,
                    scopes: [],
                    enabled: true,
                    resistable: true,
                    durable: false,
                    expiration: effects.duration(skill.stunTicks),
                }).state;

                if (execution.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = strike(battle, host, target, roundHit(self.state.round));
            }

            return battle;
        },
    });

    const bonus = compose(
        offense.setAttackContribution({
            id: skill.id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        setTiles(skill.range),
        speed(1),
    );

    const definition: skills.Definition<object, ActivationState, Vulpisfoglia> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: { killed: false },
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                const active = ref(self);
                battle = clearSkillCamouflage(battle, host);

                if (active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = update(
                    battle,
                    host,
                    compose(
                        setHook(targetKilled, {
                            id,
                            priority: 0,
                            invoke(battle, { killer, unit }) {
                                const current = active.get(battle);

                                return {
                                    state:
                                        current?.lifecycle === "ACTIVE" &&
                                        !current.state.killed &&
                                        killer === host &&
                                        side("ENEMY")(unit)
                                            ? skills.setActivationState(battle, active, {
                                                  killed: true,
                                              })
                                            : battle,
                                    value: undefined,
                                };
                            },
                        }),
                        bonus,
                    ),
                );
                battle = dp.modify(battle, skill.dp);

                return active.get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, action)
                    : battle;
            },
            onEnd(battle, host, self) {
                const unit = host.get(battle)!;
                battle = update(
                    battle,
                    host,
                    compose(
                        removeHook(targetKilled, id),
                        offense.removeAttackContribution(skill.id),
                        actions.removeSpeedContribution(skill.id),
                        setTiles(unit.definition.range.tiles),
                    ),
                );

                return self.state.killed && host.get(battle)?.lifecycle === "ACTIVE"
                    ? grantSkillCamouflage(battle, host)
                    : battle;
            },
        },
    };

    return { action, opening, skill: definition };
}
