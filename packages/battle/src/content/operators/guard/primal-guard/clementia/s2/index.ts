import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../../core/common/modifier.js";
import { ref } from "../../../../../../core/common/ref.js";
import * as projectiles from "../../../../../../core/projectile/index.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp, living } from "../../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    compose,
    removeHook,
    removing,
    setHook,
    update,
} from "../../../../../../core/unit/index.js";
import * as attacks from "../../../../../common/actions/attack.js";
import * as startup from "../../../../../common/actions/startup.js";
import { hatred } from "../../../../../common/targeting.js";
import { normalMeleeSlot } from "../../../../common/attack.js";
import { faceDeployment, select, timing } from "../attack.js";
import type { Parameters } from "../parameters.js";
import type { Clementia } from "../unit.js";
import { launch, type Storm } from "./pod.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

function lockId(self: actions.Execution) {
    return `clementia/s2-primary/${self.ref.host.id}/${self.id}`;
}

const unlock: NonNullable<attacks.AttackDefinition<Clementia>["onRelease"]> = (
    battle,
    _host,
    self,
) => {
    const target = self.state.round.targets[0];

    return target.get(battle) === undefined
        ? battle
        : update(battle, target, removeHook(removing, lockId(self)));
};

function splash(skill: Skill): attacks.AttackDefinition<Clementia>["output"] {
    return (battle, host, self) => {
        const primary = self.state.round.targets[0];
        const center = primary.get(battle);
        if (!center || !living(center)) {
            return battle;
        }

        const nearby = all(battle)
            .filter(targeting.damage(host.get(battle)!)(battle))
            .filter(targeting.inLayers(["GROUND"]))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(
                targeting.inRange(center.position, [
                    { type: "CIRCLE", offset: [0, 0], radius: 1.1 },
                ]),
            )
            .filter((target) => ref(target) !== primary);
        const targets = [primary, ...topK(nearby, skill.count - 1, hatred(battle)).map(ref)];
        const attackHit = attacks.roundHit(self.state.round);
        const execution = ref(self);

        for (const target of targets) {
            const source = host.get(battle);
            if (source?.lifecycle !== "ACTIVE" || execution.get(battle)?.lifecycle !== "ACTIVE") {
                break;
            }
            if (!canReceiveHp(battle, target)) {
                continue;
            }

            battle = damage.deal(
                battle,
                damage.createRequest({
                    source: host,
                    target,
                    attackHit,
                    attackType: target === primary ? "NORMAL" : "SPLASH",
                    applyWay: "MELEE",
                    parameters: {
                        type: "PHYSICAL",
                        attack: { power: resolveAttack(battle, source), multiplier: skill.scale },
                    },
                }),
            ).state;
        }

        return battle;
    };
}

export function createS2(skill: Skill, normal: string) {
    const opening = startup.create("clementia/s2-startup", 18);
    const swing = attacks.create<Clementia>({
        ...normalMeleeSlot,
        id: "clementia/s2-attack",
        hitType: "PHYSICAL",
        timing: timing(12),
        select: select(1),
        onStart: faceDeployment,
        onRelease: unlock,
        output: splash(skill),
        onEnd(battle, host, self, action, end) {
            battle = unlock(battle, host, self, action);

            return end.type === "CANCELLED" && end.reason === "TARGET_DEAD"
                ? actions.clearCooldown(battle, action)
                : battle;
        },
    });
    const attack: attacks.Attack<object, object, Clementia> = {
        ...swing,
        onStart(battle, host, self, action) {
            const execution = ref(self);
            battle = update(
                battle,
                self.state.round.targets[0],
                setHook(removing, {
                    id: lockId(self),
                    priority: 0,
                    invoke: (battle, { reason }) => ({
                        state: actions.cancel(
                            battle,
                            execution,
                            reason === "DEATH" ? "TARGET_DEAD" : "TARGET_LOST",
                        ),
                        value: undefined,
                    }),
                }),
            );

            return swing.onStart?.(battle, host, self, action) ?? battle;
        },
    };
    const { id, cost, sp } = skill;
    const start = compose(
        setTiles(skill.range),
        actions.setSpeedContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.speed })],
        }),
    );
    const definition: skills.Definition<object, Storm, Clementia> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: { projectile: null },
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                const active = ref(self);
                battle = attacks.resetAttack(update(battle, host, start), host, attack);

                return active.get(battle)?.lifecycle === "ACTIVE"
                    ? launch(battle, host, active, skill)
                    : battle;
            },
            onEnd(battle, host, self) {
                if (self.state.projectile !== null) {
                    battle = projectiles.remove(battle, self.state.projectile, "EXPLICIT");
                }

                battle = update(
                    battle,
                    host,
                    compose(
                        setTiles(host.get(battle)!.definition.range.tiles),
                        actions.removeSpeedContribution(id),
                    ),
                );

                return attacks.resetAttack(battle, host, normal);
            },
        },
    };

    return { opening, attack, skill: definition };
}
