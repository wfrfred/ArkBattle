import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { advance, periodic, type PeriodicTimer } from "../../../../../core/common/timer.js";
import {
    install,
    remove,
    setState,
    type Definition,
    type Effect,
} from "../../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import type * as actions from "../../../../../core/unit/capability/action/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { installContact } from "../alchemy-unit.js";
import { dotContact } from "../dot.js";
import { createThrow, slowingDot } from "./field.js";
import type { Parameters } from "./parameters.js";
import { isHeavy, talentContacts } from "./talent.js";

type Recipient = Unit & Vitality;

interface HeavyState {
    readonly timer: PeriodicTimer;
    readonly child: Ref<Effect> | null;
}

const checkInterval = secondsToTicks(0.1);

function heavyDamage(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    attack: number,
): Definition<HeavyState, Recipient> {
    const heavy = slowingDot(
        "homebound/heavy-dot",
        attack * skill.heavyDamageScale,
        skill.intervalTicks,
        skill.moveSpeed,
    );

    function clearChild(battle: BattleState, self: Effect<HeavyState, Recipient>) {
        const { child, timer } = self.state;
        if (child === null) {
            return battle;
        }

        battle = setState(battle, ref(self), { timer, child: null });

        return remove(battle, child, "CONDITION_ENDED");
    }

    function refresh(
        battle: BattleState,
        self: Effect<HeavyState, Recipient>,
        timer: PeriodicTimer,
    ) {
        const parent = ref(self);
        const unit = self.ref.host.get(battle)!;
        const state = { ...self.state, timer };
        battle = setState(battle, parent, state);

        if (!isHeavy(battle, unit, skill.massThreshold)) {
            return clearChild(battle, parent.get(battle)!);
        }
        if (self.state.child !== null) {
            return battle;
        }

        const installed = install(battle, self.ref.host, heavy, {
            source: self.source,
            scopes: [parent],
            resistable: false,
            durable: false,
            expiration: { type: "INFINITE" },
            enabled: true,
        });
        battle = installed.state;
        const child = installed.value;
        if (!child?.get(battle)) {
            return battle;
        }

        // A synchronous re-enable may already have reconciled the child.
        const current = parent.get(battle);
        if (current?.lifecycle !== "ACTIVE" || current.state !== state) {
            return remove(battle, child, "CONDITION_ENDED");
        }

        return setState(battle, parent, { ...current.state, child });
    }

    return {
        id: "homebound/heavy-contact",
        group: null,
        initialize: () => ({ timer: periodic(checkInterval), child: null }),
        onEnable: (battle, self) => refresh(battle, self, self.state.timer),
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state.timer, 1);

            return triggered
                ? refresh(battle, self, timer)
                : setState(battle, ref(self), { ...self.state, timer });
        },
        onDisable: clearChild,
    };
}

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    talent: Parameters["talent"],
    normal: Pick<actions.Definition, "id">,
) {
    return createThrow(
        skill,
        normal,
        "projectile_chr_hbound_s2",
        dotContact("homebound/dot", skill.damageScale, skill.intervalTicks),
        (battle, field, target) =>
            installContact(battle, field, target, heavyDamage(skill, field.state.attack)),
        ...talentContacts(talent),
    );
}
