import { ref } from "../../../../../core/common/ref.js";
import { install, setState, type Definition } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasSide, type Sided } from "../../../../../core/unit/capability/classification/index.js";
import {
    hasOccupancy,
    type Occupancy,
} from "../../../../../core/unit/capability/occupancy/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { entered, type Unit } from "../../../../../core/unit/index.js";
import { nearbyMelee } from "./talent.js";
import type { Parameters } from "./parameters.js";

type Host = Unit & Occupancy & Sided & skills.SkillCapability;

type Recovery = NonNullable<Parameters["moduleRecovery"]>;

interface State {
    readonly nextPulse: number | null;
}

function recoveryEffect(parameters: Recovery): Definition<State, Host> {
    return {
        id: "swire/module-recovery",
        group: null,
        initialize: () => ({ nextPulse: null }),
        onTick(battle, self) {
            const source = self.ref.host.get(battle);
            if (source === undefined) {
                return battle;
            }

            const nextPulse = self.state.nextPulse;
            const qualified =
                isPresent(source) && nearbyMelee(battle, source, parameters.range).some(() => true);

            if (!qualified) {
                return nextPulse === null
                    ? battle
                    : setState(battle, ref(self), { nextPulse: null });
            }
            if (nextPulse === null) {
                return setState(battle, ref(self), {
                    nextPulse: battle.tick + parameters.intervalTicks,
                });
            }
            if (battle.tick < nextPulse) {
                return battle;
            }

            battle = setState(battle, ref(self), {
                nextPulse: nextPulse + parameters.intervalTicks,
            });

            return skills.recover(battle, self.ref.host, "EXTERNAL", parameters.sp).state;
        },
    };
}

export function moduleRecovery(parameters: Parameters["moduleRecovery"]) {
    if (parameters === null) {
        return Hooks.empty();
    }

    const definition = recoveryEffect(parameters);

    return Hooks.empty().set(entered, {
        id: definition.id,
        priority: 0,
        invoke(battle, unit) {
            if (!hasSide(unit) || !hasOccupancy(unit) || !skills.hasSkill(unit)) {
                return { state: battle, value: undefined };
            }

            const host = ref(unit);

            return {
                state: install(battle, host, definition, {
                    source: host,
                    scopes: [],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
                value: undefined,
            };
        },
    });
}
