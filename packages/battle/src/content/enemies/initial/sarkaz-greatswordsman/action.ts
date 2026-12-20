import * as actions from "../../../../core/unit/capability/action/index.js";
import type { Relation } from "../../../../core/unit/capability/blocking/index.js";
import { createPrepared, faceTarget } from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import { selectBlocker } from "../../common/targeting.js";
import type { SarkazGreatswordsman } from "./unit.js";

export interface State {
    readonly relation: Relation | null;
}

export function createNormal() {
    const attack = createPrepared<State, object, SarkazGreatswordsman>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "MELEE",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: { relation: null } }),
        prepare(battle, host, self) {
            const source = host.get(battle)!;
            const { relation } = source.blockable;
            if (relation === null) {
                return { state: battle, value: null };
            }

            const opening = self.state.relation !== relation;
            const targets = selectBlocker(battle, source);

            return {
                state: opening ? actions.setState(battle, actions.ref(self), { relation }) : battle,
                value: {
                    targets,
                    variant: opening ? "OPENING" : "FOLLOW_UP",
                    hitType: "PHYSICAL",
                    data: {},
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: opening ? 45 : 33,
                        triggers: [{ type: "RELEASE", offsetTicks: opening ? 27 : 15 }],
                        minScale: 0.1,
                        maxScale: 1,
                    },
                },
            };
        },
        onStart: faceTarget,
        output: meleeOutput("PHYSICAL"),
    });

    const select: NonNullable<actions.CapabilityDefinition<SarkazGreatswordsman>["select"]> = (
        battle,
        self,
    ) => {
        const current = self.action.actions.get(attack)!;
        const { relation } = self.blockable;
        // Entering combat on cooldown forfeits the opening windup.
        if (
            relation !== current.state.relation &&
            (relation === null || !actions.canStart(battle, actions.ref(current)))
        ) {
            battle = actions.setState(battle, actions.ref(current), { relation });
        }

        return { state: battle, value: relation === null ? [] : [attack.id] };
    };

    return { attack, select };
}
