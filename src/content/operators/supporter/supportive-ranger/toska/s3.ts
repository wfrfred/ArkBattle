import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { stun } from "../../../../../core/effects/abnormal/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { update } from "../../../../../core/unit/index.js";
import * as attack from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { retainPrimary } from "../../../../common/targeting.js";
import { strike, targets, type Shot } from "../attack.js";
import type { Parameters } from "./parameters.js";
import { assignOrTrigger } from "./transfer.js";
import type { Talents } from "./talent.js";
import type { Toska } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

function barrage(skill: Skill) {
    const launch = singleTarget.create<Toska, Shot>(
        { id: "projectile_chr_tocka_s3", speedPerSecond: 6, lifetimeTicks: secondsToTicks(10) },
        (battle, source, target, shot) => {
            battle = strike(battle, source, target, shot, skill.scale);

            return canReceiveHp(battle, target)
                ? effects.install(battle, target, stun, {
                      source,
                      scopes: [],
                      expiration: effects.duration(skill.stunTicks),
                      enabled: true,
                      resistable: true,
                      durable: false,
                  }).state
                : battle;
        },
    );

    return attack.createPrepared<object, skills.ActivationRef, Toska>({
        id: "toska/barrage",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const unit = host.get(battle)!;
            const activation = unit.skill.activation;

            return {
                state: battle,
                value:
                    activation?.lifecycle === "ACTIVE"
                        ? {
                              data: ref(activation),
                              targets: targets(battle, unit, 1),
                              hitType: "PHYSICAL",
                              timing: {
                                  type: "SCALED",
                                  beginTicks: 0,
                                  durationTicks: 63,
                                  triggers: [{ type: "RELEASE", offsetTicks: 3 }],
                                  minScale: 0.1,
                                  maxScale: 1,
                              },
                          }
                        : null,
            };
        },
        onStart: attack.faceTarget,
        output(battle, host, self) {
            const { round } = self.state;
            const unit = host.get(battle)!;
            const selected = retainPrimary(
                battle,
                targets(battle, unit, skill.targets),
                round.targets[0],
            );
            const shot = { power: resolveAttack(battle, unit), attackHit: attack.roundHit(round) };

            for (const target of selected) {
                if (
                    round.data.get(battle)?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                battle = launch(battle, host, target, shot);
            }

            return battle;
        },
    });
}

export function createS3(skill: Skill, talents: Talents) {
    const begin = startup.create("toska/s3-begin", 24);
    const volley = barrage(skill);
    const definition: skills.Definition<object, object, Toska> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: begin.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = update(
                    battle,
                    host,
                    actions.setSpeedContribution({
                        id: skill.id,
                        group: null,
                        value: [modifier({ addition: skill.speed })],
                    }),
                );
                battle = attack.resetAttack(battle, host, volley.id);

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? assignOrTrigger(battle, host, skill, talents)
                    : battle;
            },
            onEnd(battle, host) {
                battle = update(battle, host, actions.removeSpeedContribution(skill.id));

                return attack.resetAttack(battle, host, "normal-attack");
            },
        },
    };

    return { definition, actions: [begin, volley], active: [volley.id] };
}
