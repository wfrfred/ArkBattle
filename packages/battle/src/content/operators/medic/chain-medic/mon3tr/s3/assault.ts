import type { State } from "../../../../../../core/battle/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import { blockFree } from "../../../../../../core/effects/abnormal/index.js";
import { healFree, undead } from "../../../../../../core/effects/protection/index.js";
import { untargetable } from "../../../../../../core/effects/visibility.js";
import { secondsToTicks } from "../../../../../../core/tick.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import { blocker } from "../../../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../../core/unit/capability/vitality/index.js";
import { compose, removeHook, setHook, update } from "../../../../../../core/unit/index.js";
import { create, faceTarget, roundHit } from "../../../../../common/actions/attack.js";
import { hatred } from "../../../../../common/targeting.js";
import { selectByBlockCapacity } from "../../../../common/group-attack.js";
import { arrive } from "../../projectile.js";
import { healingChain } from "../attack.js";
import { degeneration } from "../loss.js";
import type { Parameters, S3 } from "../parameters.js";
import { ownsReconstruction } from "../summons/identity.js";
import type { Mon3tr } from "../unit.js";
import type { Meltdown } from "./card.js";
import { mark } from "./movement.js";

export function createAssault(parameters: Parameters, skill: S3) {
    const chain = healingChain(
        parameters.chain,
        (source, target, battle) =>
            source.ref === target.ref || ownsReconstruction(source, target, battle),
    );

    return create<Mon3tr>({
        id: "mon3tr/assault",
        normalAttack: true,
        applyWay: "MELEE",
        hitType: null,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 45,
            triggers: [{ type: "RELEASE", offsetTicks: 20 }],
            minScale: 0.1,
            maxScale: 1,
        },
        onStart: faceTarget,
        select: (battle, host) => ({
            state: battle,
            value: selectByBlockCapacity(battle, host.get(battle)!, hatred(battle)),
        }),
        onRelease: (battle, host) =>
            arrive(
                battle,
                host,
                host.get(battle)!.position,
                chain,
                skill.healingScale,
                (battle) => battle,
            ),
        output(battle, host, self) {
            const { round } = self.state;

            for (const target of round.targets) {
                const current = host.get(battle);
                if (
                    current?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }
                if (!vitality.canReceiveHp(battle, target)) {
                    continue;
                }

                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: host,
                        target,
                        attackHit: roundHit(round),
                        applyWay: "MELEE",
                        parameters: {
                            type: "TRUE",
                            attack: { power: offense.resolveAttack(battle, current) },
                        },
                    }),
                ).state;
            }

            return battle;
        },
    });
}

const permanent = {
    enabled: true,
    durable: true,
    resistable: false,
    expiration: { type: "INFINITE" },
} as const;

function protect(
    host: Ref<Mon3tr>,
    active: Ref<skills.Activation<Meltdown>>,
): vitality.LossCommittingHook {
    const id = "mon3tr/lethal-return";

    return {
        id,
        priority: 2000,
        invoke(battle, { request, received }, pending) {
            const unit = host.get(battle);
            const skill = active.get(battle);
            if (pending.hp > 0 || unit?.lifecycle !== "ACTIVE" || skill?.lifecycle !== "ACTIVE") {
                return { state: battle, value: pending };
            }

            // 保存归零前比例，但让这笔生命减少提交后再切换实例。
            battle = skills.setActivationState(battle, active, {
                ...skill.state,
                lethalRatio: vitality.hpRatio(unit),
            });
            battle = update(
                battle,
                host,
                compose(
                    removeHook(vitality.lossCommitting, id),
                    setHook(vitality.lossCommitted, {
                        id,
                        priority: 2000,
                        accepts: (_battle, context) =>
                            context.request === request && context.received === received,
                        invoke: (battle) => ({
                            state: skills.cancel(battle, active, "LETHAL_DAMAGE"),
                            value: undefined,
                        }),
                    }),
                ),
            );

            for (const effect of [undead, blockFree, healFree, untargetable]) {
                battle = effects.install<object, Mon3tr>(battle, host, effect, {
                    ...permanent,
                    source: host,
                    scopes: [],
                }).state;
            }

            return { state: battle, value: { ...pending, hp: 1 } };
        },
    };
}

export function resume(
    battle: State,
    host: Ref<Mon3tr>,
    active: skills.Activation<Meltdown>,
    token: Parameters["reconstruction"],
    skill: S3,
) {
    const id = skill.id;
    battle = update(
        battle,
        host,
        compose(
            setTiles(skill.range),
            offense.setAttackContribution({
                id,
                group: null,
                value: [modifier({ multiplier: skill.attack })],
            }),
            actions.setIntervalContribution({
                id,
                group: null,
                value: [modifier({ addition: skill.intervalDeltaTicks })],
            }),
            blocker.setCapacityContribution({
                id,
                group: null,
                value: [{ type: "ADD", value: skill.capacity }],
            }),
            vitality.setMaxHpContribution({
                id,
                group: null,
                value: [modifier({ finalAddition: skill.maxHp })],
            }),
            setHook(vitality.lossCommitting, protect(host, ref(active))),
        ),
    );

    if (ref(active).get(battle)?.lifecycle !== "ACTIVE") {
        return battle;
    }

    battle = effects.install(battle, host, degeneration(skill.loss, secondsToTicks(0.1)), {
        ...permanent,
        source: host,
        scopes: [ref(active)],
    }).state;
    const current = ref(active).get(battle);

    return current?.lifecycle === "ACTIVE" ? mark(battle, host, current, token) : battle;
}
