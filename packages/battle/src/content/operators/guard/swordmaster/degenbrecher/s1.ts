import type { State } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../core/hook.js";
import { update, type Unit } from "../../../../../core/unit/index.js";
import { hasAction } from "../../../../../core/unit/capability/action/index.js";
import { turn } from "../../../../../core/unit/capability/facing/index.js";
import { hasRange, setTiles } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { roundHit } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { hasMelee, melee } from "../../../../common/targeting.js";
import { normalMeleeSlot } from "../../../common/attack.js";
import { doubleStrike, normalBehavior } from "../attack.js";
import { slash } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Degenbrecher } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    function refresh(battle: State, host: Ref<Unit & skills.SkillCapability>) {
        const self = host.get(battle);
        if (
            self?.lifecycle !== "ACTIVE" ||
            self.skill.activation !== null ||
            !hasRange(self) ||
            !hasAction(self) ||
            self.action.actions.get(normalMeleeSlot.id)?.execution?.lifecycle === "ACTIVE"
        ) {
            return battle;
        }

        const ready = self.skill.sp!.value >= skills.resolveSpCost(battle, self);

        return update(
            battle,
            ref(self),
            setTiles(ready ? skill.range : self.definition.range.tiles),
        );
    }

    const change = {
        id: "degenbrecher/ready",
        priority: 0,
        invoke: (battle: State, { host }: skills.Context<unknown>) => ({
            state: refresh(battle, host),
            value: undefined,
        }),
    };
    const hooks = Hooks.empty()
        .set(skills.spModified, change)
        .set(skills.spRecovered, change)
        .set(skills.spPaid, change)
        .set(skills.activationEnded, change);
    const selected = replacement.create<object, object, Degenbrecher>({
        ...normalMeleeSlot,
        skill,
        normal: { ...normalBehavior(12, 20), onEnd: refresh },
        enhanced: {
            hasTarget: (battle, self) =>
                hasMelee(battle, self, fromTiles(skill.range, self.occupancy.direction)),
            prepare(battle, host) {
                const self = host.get(battle)!;

                return {
                    state: battle,
                    value: {
                        timing: doubleStrike(40, 14, 16),
                        hitType: "PHYSICAL",
                        data: {},
                        targets: melee(
                            battle,
                            self,
                            fromTiles(skill.range, self.occupancy.direction),
                            1,
                        ),
                    },
                };
            },
            onStart: (battle, host) =>
                turn(
                    battle,
                    host,
                    host.get(battle)!.occupancy.direction === "LEFT" ? "LEFT" : "RIGHT",
                ),
            output(battle, host, self) {
                const source = host.get(battle)!;
                const targets = melee(
                    battle,
                    source,
                    fromTiles(skill.range, source.occupancy.direction),
                    skill.count,
                );

                return slash(battle, host, ref(self), targets, {
                    attackHit: roundHit(self.state.round),
                    family: "DURING_SKILL",
                    scale: skill.scale,
                });
            },
        },
    });

    return { ...selected, hooks };
}
