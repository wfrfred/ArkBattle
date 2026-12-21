import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { create, resetAttack } from "../../../../common/actions/attack.js";
import { create as startup } from "../../../../common/actions/startup.js";
import { ref } from "../../../../../core/common/ref.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { enemies, hit, selectPrimary, type Target } from "../attack.js";
import { defenses } from "../trait.js";
import type { Parameters, S2, S3 } from "./parameters.js";
import type { Snowfall } from "./snow.js";
import type { Pramanix } from "./unit.js";

export type Activation = skills.ActivationDefinition<object, object, Pramanix>;

export function sustained(
    trait: Parameters["trait"],
    snow: Snowfall,
    skill: S2 | S3,
    beginTicks: number,
    release: number,
    activation: Pick<Activation, "trigger" | "initialize" | "operations" | "onStart" | "onEnd">,
) {
    const id =
        skill.type === "S2" ? "pramanix-the-prerita/frost" : "pramanix-the-prerita/mountains";
    const begin = startup(id + "-begin", beginTicks);
    const attack = create<Pramanix>({
        id,
        normalAttack: true,
        applyWay: "MELEE",
        period: { type: "ATTACK_SPEED" },
        hitType: "ARTS",
        timing: {
            type: "SCALED",
            durationTicks: 60,
            beginTicks: 0,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: release }],
        },
        select: selectPrimary,
        output(battle, host, self) {
            const targets: Target[] = [...enemies(battle, host.get(battle)!).map(ref)];
            const primary = self.state.round.targets[0];
            if (
                skill.type === "S2" &&
                canReceiveHp(battle, primary) &&
                !targets.includes(primary)
            ) {
                targets.push(primary);
            }

            const execution = ref(self);

            for (const target of targets) {
                if (execution.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = hit(battle, host, execution, target, self.state.round, skill.scale);
            }

            return battle;
        },
    });

    return {
        actions: [begin, attack],
        attackId: id,
        activation: {
            ...activation,
            requirement: skill.cost,
            cost: skill.cost,
            startup: begin.id,
            ignoreRestrictions: [],
            onStart(battle, host, self, reference) {
                battle = update(battle, host, defenses(trait.partial));
                battle = snow.switchMode(battle, host, skill);

                return activation.onStart?.(battle, host, self, reference) ?? battle;
            },
            onEnd(battle, host, self, reference, end) {
                battle = resetAttack(battle, host, attack);
                battle = snow.switchMode(battle, host, null);
                battle = update(battle, host, defenses(trait.normal));

                return activation.onEnd?.(battle, host, self, reference, end) ?? battle;
            },
        } satisfies Activation,
    };
}
