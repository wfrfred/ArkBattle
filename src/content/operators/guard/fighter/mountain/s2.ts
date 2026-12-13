import type { State } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { compose, update, type Unit } from "../../../../../core/unit/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as range from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { createPrepared } from "../../../../common/actions/attack.js";
import { normalMeleeSlot } from "../../../common/attack.js";
import { createNormal, punch } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Round } from "./talent.js";
import type { Mountain } from "./unit.js";

export function createS2(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S2" }>,
) {
    const normal = createNormal(parameters);
    const sweep = createPrepared<object, Round, Mountain>({
        ...normalMeleeSlot,
        id: "mountain/sweep",
        ...punch(parameters, {
            duration: () => 18,
            triggers: [{ type: "RELEASE", offsetTicks: 10 }],
            count: (unit) =>
                Math.max(1, blocker.resolveCapacity(unit.definition.blocker, unit.blocker)),
            scale: 1,
            chanceOverride: null,
        }),
    });
    const id = "mountain/stance";
    const apply = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        vitality.setContribution("defense", {
            id,
            group: null,
            value: [modifier({ finalScaler: 1 + skill.defense })],
        }),
        vitality.setContribution("recoveryRatio", {
            id,
            group: null,
            value: [modifier({ addition: skill.recovery })],
        }),
        range.setTiles(skill.range),
        blocker.setCapacityContribution({
            id,
            group: null,
            value: [{ type: "ADD", value: skill.capacity }],
        }),
    );
    const clear = compose(
        offense.removeAttackContribution(id),
        vitality.removeContribution("defense", id),
        vitality.removeContribution("recoveryRatio", id),
        range.setTiles(parameters.range),
        blocker.removeCapacityContribution(id),
    );
    const stance: effects.Definition<object, Mountain> = {
        id,
        group: { id, type: "UNIQUE" },
        initialize: () => ({}),
        onEnable: (battle, self) => update(battle, self.ref.host, apply),
        onDisable: (battle, self) => update(battle, self.ref.host, clear),
    };
    const currentStance = (battle: State, host: Ref<Unit>) =>
        effects
            .forHost(battle, host)
            .find((e) => e.definition === stance && e.lifecycle !== "ENDING");
    const definition: Definition<object, object, Mountain> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks: 0 } }),
            onStart(battle, host, self) {
                const previous = currentStance(battle, host);
                battle = previous
                    ? effects.remove(battle, ref(previous), "TOGGLED")
                    : effects.install(battle, host, stance, {
                          source: host,
                          scopes: [],
                          enabled: true,
                          durable: true,
                          resistable: false,
                          expiration: { type: "INFINITE" },
                      }).state;

                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = actions.cancelForUnit(battle, host, "MODE_CHANGED");
                const unit = host.get(battle);
                if (unit?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                // ToggleSkill keeps the attack clock when switching modes (_restartFSM = 0).
                const from = unit.action.actions.get(previous ? sweep.id : normal.id)!;
                const to = unit.action.actions.get(previous ? normal.id : sweep.id)!;

                return actions.setCooldown(battle, ref(to), from.cooldown);
            },
        },
    };

    return {
        skill: definition,
        action: {
            definitions: [normal, sweep],
            select: (battle: State, self: Mountain) => ({
                state: battle,
                value: [
                    currentStance(battle, ref(self))?.lifecycle === "ACTIVE" ? sweep.id : normal.id,
                ],
            }),
        },
    };
}
