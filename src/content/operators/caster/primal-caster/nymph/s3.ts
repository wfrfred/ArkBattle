import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, ref, update } from "../../../../../core/unit/index.js";
import { create, faceTarget, resetAttack, roundHit } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { selectTargets } from "../attack.js";
import { isInBurst } from "../trait.js";
import { timing, type createNormal } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Nymph } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

function attack(skill: Skill) {
    const launch = singleTarget.create<
        Nymph,
        { readonly power: number; readonly attackHit: damage.AttackHit }
    >(
        { id: "projectile_chr_nymph_s3", speedPerSecond: 10, lifetimeTicks: 300 },
        (battle, host, target, snapshot) => {
            const split = isInBurst(target.get(battle)!, "NECROSIS");
            const owner = host.get(battle);
            const power = owner ? offense.resolveAttack(battle, owner) : snapshot.power;
            battle = damage.deal(
                battle,
                damage.createRequest({
                    source: owner ? host : null,
                    target,
                    attackHit: snapshot.attackHit,
                    applyWay: "RANGED",
                    parameters: {
                        type: "ARTS",
                        attack: { power, multiplier: split ? skill.artsScale : 1 },
                    },
                }),
            ).state;

            if (!split) {
                return battle;
            }

            const source = host.get(battle);

            return damage.deal(
                battle,
                damage.createRequest({
                    source: source ? host : null,
                    target,
                    attackHit: snapshot.attackHit,
                    applyWay: "RANGED",
                    attackType: "BUFF",
                    parameters: {
                        type: "ELEMENTAL",
                        attack: {
                            power: source ? offense.resolveAttack(battle, source) : snapshot.power,
                            multiplier: skill.elementalScale,
                        },
                    },
                }),
            ).state;
        },
    );

    return create<Nymph>({
        id: "nymph/s3",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing,
        hitType: "ARTS",
        select: (battle, host) => ({
            state: battle,
            value: selectTargets(battle, host.get(battle)!, skill.maxTargets),
        }),
        onStart: faceTarget,
        output(battle, host, self) {
            const { round } = self.state;
            const attackHit = roundHit(round);

            for (const target of round.targets) {
                const source = host.get(battle);
                if (source?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = launch(battle, host, target, {
                    power: offense.resolveAttack(battle, source),
                    attackHit,
                });
            }

            return battle;
        },
    });
}

export function createS3(skill: Skill, normal: ReturnType<typeof createNormal>) {
    const opening = startup.create("nymph/s3-startup", 8);
    const action = attack(skill);
    const { id } = skill;
    const enter = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setSpeedContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.speed })],
        }),
        setTiles(skill.range),
    );
    const definition: Definition<object, object, Nymph> = {
        id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = update(battle, host, enter);

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, action)
                    : battle;
            },
            onEnd(battle, host) {
                const source = host.get(battle);
                if (!source) {
                    return battle;
                }

                battle = update(
                    battle,
                    host,
                    compose(
                        offense.removeAttackContribution(id),
                        actions.removeSpeedContribution(id),
                        setTiles(source.definition.range.tiles),
                    ),
                );

                return resetAttack(battle, host, normal);
            },
        },
    };

    return { opening, action, skill: definition };
}
