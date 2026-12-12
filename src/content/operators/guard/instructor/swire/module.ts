import { ref } from "../../../../../core/common/ref.js";
import * as timer from "../../../../../core/common/timer.js";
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
    readonly pulse: timer.PeriodicTimer | null;
}

function recoveryEffect(parameters: Recovery): Definition<State, Host> {
    return {
        id: "swire/module-recovery",
        group: null,
        initialize: () => ({ pulse: null }),
        onTick(battle, self) {
            const source = self.ref.host.get(battle);
            if (source === undefined) {
                return battle;
            }

            const { pulse } = self.state;
            const qualified =
                isPresent(source) && nearbyMelee(battle, source, parameters.range).some(() => true);

            if (!qualified) {
                return pulse === null ? battle : setState(battle, ref(self), { pulse: null });
            }
            if (pulse === null) {
                return setState(battle, ref(self), {
                    pulse: timer.periodic(parameters.intervalTicks),
                });
            }

            const step = timer.advance(pulse, 1);
            battle = setState(battle, ref(self), { pulse: step.timer });

            return step.triggered
                ? skills.recover(battle, self.ref.host, "EXTERNAL", parameters.sp).state
                : battle;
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
