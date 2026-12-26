import { ref } from "../../../../../core/common/ref.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, setHook, update } from "../../../../../core/unit/index.js";
import { faceTarget } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { hasMeleeTarget, normalMeleeSlot } from "../../../common/attack.js";
import { normalBehavior, prepareStrike } from "../attack.js";
import {
    consecutive,
    expandedReach,
    normalReach,
    normalTiming,
    reselectAndStrike,
} from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Viviana } from "./unit.js";

interface Mode {
    readonly charged: boolean;
}

const doubleStrike = consecutive(normalTiming, 2);
const tripleStrike = consecutive(normalTiming, 3);

export function isCharged(skill: skills.Skill) {
    return "charged" in skill.state && skill.state.charged === true;
}

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    const reach = expandedReach(skill.range);

    const base = replacement.create<object, object, Viviana>({
        ...normalMeleeSlot,
        skill,
        normal: normalBehavior(normalTiming),
        enhanced: {
            hasTarget: hasMeleeTarget,
            prepare(battle, host) {
                const self = host.get(battle)!;
                const charged = self.skill.definition === definition && isCharged(self.skill);
                const strike = prepareStrike(battle, self, charged ? tripleStrike : doubleStrike);

                return charged
                    ? { state: battle, value: { ...strike.value, variant: "CHARGED" } }
                    : strike;
            },
            onStart: faceTarget,
            output: (battle, host, self) => reselectAndStrike(battle, host, self, 1, skill.scale),
        },
    });
    const definition: skills.Definition<Mode, object, Viviana> = {
        ...base.skill,
        initialize: (battle) => ({ state: battle, value: { charged: false } }),
        onEnter(battle, host, self) {
            const skillRef = ref(self);
            const charge: skills.Hook<skills.Recovered | skills.Modified> = {
                id: "viviana/charge",
                priority: 0,
                invoke(battle, { event }) {
                    const currentSkill = skillRef.get(battle);
                    if (
                        currentSkill !== undefined &&
                        event.current >= skills.resolveSpCapacity(battle, host.get(battle)!) &&
                        !currentSkill.state.charged
                    ) {
                        battle = skills.setState(battle, skillRef, { charged: true });
                        battle = update(battle, host, reach);
                    }

                    return { state: battle, value: undefined };
                },
            };

            return update(
                battle,
                host,
                compose(setHook(skills.spRecovered, charge), setHook(skills.spModified, charge)),
            );
        },
        activation: {
            ...base.skill.activation!,
            onStart(battle, host, _self, skillRef) {
                const current = skillRef.get(battle)!;

                return current.state.charged
                    ? skills.modify(battle, host, -current.sp!.value, true).state
                    : battle;
            },
            onEnd(battle, host, _self, skillRef) {
                if (!skillRef.get(battle)!.state.charged) {
                    return battle;
                }

                battle = skills.setState(battle, skillRef, { charged: false });

                return update(battle, host, normalReach(host.get(battle)!));
            },
        },
    };

    return { attack: base.action, skill: definition };
}
