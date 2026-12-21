import type { ExecutionRef } from "arkbattle/core/unit/capability/action/index.js";
import type { ActivationRef } from "arkbattle/core/unit/capability/skill/index.js";
import type { BoardPresentation } from "../presentation/board.js";
import type { AnimationModel } from "../presentation/model.js";
import type { UnitSnapshot } from "../scene/index.js";
import { UnitBindings } from "./bindings.js";
import {
    UnitAnimation,
    type ActionOpening,
    type ActionPlayback,
    type ActivationPlayback,
    type Pose,
} from "./animation.js";

type Operation = (animation: UnitAnimation) => void;

interface Deferred {
    readonly time: number;
    readonly apply: Operation;
}

function samePose(a: Pose, b: Pose): boolean {
    return (
        a.active === b.active &&
        a.mode === b.mode &&
        a.frozen === b.frozen &&
        a.moving === b.moving &&
        a.stunned === b.stunned &&
        a.startup === b.startup &&
        a.channel?.activation === b.channel?.activation &&
        a.channel?.endsAtSeconds === b.channel?.endsAtSeconds
    );
}

export class UnitPlayback {
    private readonly actions = new WeakMap<ExecutionRef, ActionPlayback>();
    private readonly skills = new WeakMap<ActivationRef | ExecutionRef, ActivationPlayback>();
    private readonly pending: Deferred[] = [];
    private animation?: UnitAnimation;
    private pose?: Pose;
    private count = 0;
    private disposed = false;

    constructor(
        private readonly view: BoardPresentation,
        readonly unit: Pick<UnitSnapshot, "key" | "definitionId" | "deployDirection">,
        readonly skillId: string | null,
        private readonly hasStartup: boolean,
        public time: number,
    ) {}

    bind(model: AnimationModel): void {
        if (this.disposed) {
            return;
        }
        const { key, deployDirection } = this.unit;
        const player = this.view.bind(key, model, this.pending[0]?.time ?? this.time);
        const bindings = new UnitBindings(model.binding, deployDirection, this.skillId);
        const animation = (this.animation = new UnitAnimation(player, bindings, this.hasStartup));
        for (const op of this.pending) {
            player.advanceTo(op.time);
            op.apply(animation);
        }
        this.pending.length = 0;
        player.advanceTo(this.time);
        if (this.pose) {
            animation.synchronize(this.pose);
        }
    }

    private run(apply: Operation): void {
        if (this.animation) {
            apply(this.animation);
        } else if (!this.disposed) {
            if (this.pending.length >= 64) {
                this.pending.length = 0;
            }
            this.pending.push({ time: this.time, apply });
        }
    }

    synchronize(pose: Pose): void {
        if (this.animation || !this.pose || !samePose(this.pose, pose)) {
            this.run((animation) => {
                animation.synchronize(pose);
            });
        }
        this.pose = pose;
    }

    deploy(): void {
        const form = this.pose ?? { active: false, mode: null };
        this.run((animation) => {
            animation.deploy(form);
        });
    }

    transition(mode: string): void {
        this.run((animation) => {
            animation.transition(mode);
        });
    }

    dispose(death = false): boolean {
        this.disposed = true;
        this.pending.length = 0;
        return !!(death && this.animation && this.pose && this.animation.die(this.pose));
    }

    get clip() {
        return this.animation?.player.sample(this.time);
    }

    launch(capture: ReturnType<BoardPresentation["launch"]>): void {
        const time = this.time;
        this.run((animation) => {
            const { pose, index } = animation.launch(time);
            capture(pose, index, animation.player.sample(time));
        });
    }

    start(
        execution: ExecutionRef,
        selection: Omit<ActionPlayback, "index">,
        opening: ActionOpening,
    ): void {
        const action = { ...selection, index: this.count++ };
        this.actions.set(execution, action);
        this.run((animation) => {
            animation.start(action, opening);
        });
    }

    body(execution: ExecutionRef, factor: number): void {
        const action = this.actions.get(execution);
        if (action) {
            this.run((animation) => {
                animation.body(action, factor);
            });
        }
    }

    end(
        execution: ExecutionRef,
        reason: "ACTION_RELEASED" | "ACTION_FINISHED" | "ACTION_CANCELLED",
    ): void {
        const action = this.actions.get(execution);
        if (!action || (reason === "ACTION_RELEASED" && !action.endOnRelease)) {
            return;
        }
        this.actions.delete(execution);
        this.run((animation) => {
            animation.end(action, reason === "ACTION_CANCELLED");
        });
    }

    endSession(id: string): void {
        this.run((animation) => {
            animation.endSession(id);
        });
    }

    activation(reference: ActivationRef | ExecutionRef): ActivationPlayback {
        let result = this.skills.get(reference);
        if (!result) {
            result = {};
            this.skills.set(reference, result);
        }
        return result;
    }

    startup(execution: ExecutionRef, startedAtSeconds = this.time): void {
        const action = this.activation(execution);
        const form = { active: false, mode: this.pose?.mode ?? null };
        this.run((animation) => {
            animation.beginSkill(form, action, startedAtSeconds);
        });
    }

    activate(reference: ActivationRef, mode: string | null): void {
        const activation = this.activation(reference);
        this.run((animation) => {
            animation.activate({ active: true, mode }, activation);
        });
    }

    stage(reference: ActivationRef, index: number): void {
        const record = this.skills.get(reference);
        const form = { active: true, mode: this.pose?.mode ?? null };
        if (record) {
            this.run((animation) => {
                animation.stage(form, record, index);
            });
        }
    }

    endSkill(reference: ActivationRef | ExecutionRef, cancelled: boolean, startup = false): void {
        const record = this.skills.get(reference);
        if (!record) {
            return;
        }
        this.skills.delete(reference);
        this.run(() => {
            if (cancelled) {
                record.channel?.stop();
                record.opening?.stop();
            } else {
                record.channel?.finish(record.end);
                if (startup) {
                    record.opening?.finish();
                }
            }
        });
    }
}
