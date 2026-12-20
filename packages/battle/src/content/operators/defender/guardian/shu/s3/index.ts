import { create as modifier } from "../../../../../../core/common/modifier.js";
import { ref } from "../../../../../../core/common/ref.js";
import { fromTiles } from "../../../../../../core/geometry/range.js";
import * as offense from "../../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../../core/unit/index.js";
import { createPrepared, faceTarget, resetAttack } from "../../../../../common/actions/attack.js";
import { meleeOutput } from "../../../../../common/actions/melee.js";
import * as startup from "../../../../../common/actions/startup.js";
import { melee } from "../../../../../common/targeting.js";
import { normalMeleeSlot } from "../../../../common/attack.js";
import { heal, lowestHp, wounded } from "../../healing.js";
import { attackTiming, healingTiming, resumeAttack } from "../attack.js";
import type { Farm } from "../farm.js";
import type { Parameters } from "../parameters.js";
import type { Shu } from "../unit.js";
import { startListening } from "./listener.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

const ownTile = fromTiles([[0, 0]], "RIGHT");

export function createS3(skill: Skill, normal: string, cross: Farm["cross"]) {
    const { id, cost } = skill;
    const opening = startup.create("shu/s3-startup", 5);
    const strike = meleeOutput("PHYSICAL");
    const attack = createPrepared<object, { readonly mode: "ATTACK" | "HEAL" }, Shu>({
        ...normalMeleeSlot,
        id: "shu/s3-attack",
        prepare(battle, host) {
            const source = host.get(battle)!;
            const enemies = melee(battle, source, ownTile, 1);
            if (enemies.length > 0) {
                return {
                    state: battle,
                    value: {
                        hitType: "PHYSICAL",
                        variant: "ATTACK",
                        timing: attackTiming,
                        targets: enemies,
                        data: { mode: "ATTACK" },
                    },
                };
            }

            return {
                state: battle,
                value: {
                    hitType: null,
                    variant: "HEAL",
                    timing: healingTiming,
                    targets: lowestHp(battle, wounded(battle, source, skill.range), 1),
                    data: { mode: "HEAL" },
                },
            };
        },
        onStart: faceTarget,
        onRelease(battle, host, self) {
            if (self.state.round.data.mode === "HEAL") {
                return battle;
            }

            const targets = lowestHp(battle, wounded(battle, host.get(battle)!, skill.range), 1);

            return heal(battle, host, self, targets, 1);
        },
        output: (battle, host, self, action, index) =>
            self.state.round.data.mode === "HEAL"
                ? heal(battle, host, self, self.state.round.targets, 1)
                : strike(battle, host, self, action, index),
    });

    const definition: Definition<object, object, Shu> = {
        id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                const active = ref(self);
                battle = resetAttack(battle, host, attack);

                if (active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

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
                    ),
                );

                return startListening(battle, host, active, skill, cross);
            },
            onEnd(battle, host) {
                const source = host.get(battle)!;
                const ticks = source.occupancy.direction === "UP" ? 5 : 15;
                battle = update(
                    battle,
                    host,
                    compose(
                        setTiles(source.definition.range.tiles),
                        offense.removeAttackContribution(id),
                    ),
                );

                return resumeAttack(battle, host, normal, ticks);
            },
        },
    };

    return { opening, attack, skill: definition };
}
