import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { shopCatalog } from "virtual:sandbox-shop";
import { Artwork } from "../Artwork.js";
import { Preparation } from "../board/Preparation.js";
import type { SandboxController } from "../controller.js";
import type { UiSnapshot } from "../selectors.js";
import { Details, Goods, numerals, Price } from "./Goods.js";
import {
    openShop,
    purchase,
    purchaseBlock,
    recruit,
    refresh,
    restock,
    swapEquipment,
    upgrade,
    type Offer,
    type ShopSession,
} from "./session.js";
import "./shop.css";

interface ShopProps {
    readonly controller: SandboxController;
    readonly view: UiSnapshot;
    readonly busy: boolean;
    readonly setBusy: (value: boolean) => void;
}

export function Shop({ controller, view, busy, setBusy }: ShopProps) {
    const scenario = controller.currentScenario();
    const owned = scenario.plan.squad.map((entry) => entry.id);
    const started = controller.hasStarted();
    const [session, setSession] = useState(() => openShop(scenario.options.seed, owned));
    const [collapsed, setCollapsed] = useState(false);
    const [detail, setDetail] = useState<Offer | null>(null);
    const [error, setError] = useState("");
    const shelf = useRef<HTMLDivElement>(null);
    const { level, upgradePrice, operatorCount } = session.level;
    const { refreshPrice } = shopCatalog;
    const space = controller.benchCards().includes(null);
    const visible = !started && !scenario.options.manual;
    const busyBoard = busy || view.draggingCardRef !== null || view.pendingPickerLabel !== null;

    useEffect(() => {
        if (started && !scenario.options.manual) {
            setSession((current) =>
                restock(
                    current,
                    scenario.plan.squad.map((entry) => entry.id),
                ),
            );
            setDetail(null);
            setError("");
        }
    }, [started, scenario]);

    function update(next: (current: ShopSession) => ShopSession) {
        setError("");
        setDetail(null);
        setSession(next);
    }

    function reroll() {
        update((current) => refresh(current, owned));
    }

    function toggleFreeze() {
        update((current) => ({ ...current, frozen: !current.frozen }));
    }

    async function buy(slot: number) {
        const offer = session.slots[slot];
        if (!offer || busyBoard) {
            return;
        }
        const blocked = purchaseBlock(session, offer, owned, space);
        if (blocked) {
            setError(blocked);
            return;
        }
        if ("operatorId" in offer) {
            setBusy(true);
            try {
                const battle = await recruit(scenario, offer);
                if (scenario !== controller.currentScenario() || controller.hasStarted()) {
                    return;
                }
                controller.reset(battle);
            } catch (reason) {
                setError(reason instanceof Error ? reason.message : String(reason));
                return;
            } finally {
                setBusy(false);
            }
        }
        update((current) => purchase(current, slot, owned, space));
    }

    function hide() {
        setCollapsed((value) => !value);
        setDetail(null);
        setError("");
    }

    useLayoutEffect(() => {
        if (!visible || busyBoard) {
            return;
        }
        function key(event: KeyboardEvent) {
            if (
                event.repeat ||
                event.ctrlKey ||
                event.metaKey ||
                event.altKey ||
                document.querySelector("dialog[open]")
            ) {
                return;
            }
            switch (event.code) {
                case "KeyD":
                    reroll();
                    break;
                case "KeyS":
                    toggleFreeze();
                    break;
                case "KeyX":
                    hide();
                    break;
                case "Escape":
                    setDetail(null);
                    setError("");
                    break;
            }
        }
        window.addEventListener("keydown", key);
        return () => {
            window.removeEventListener("keydown", key);
        };
    });

    useEffect(() => {
        if (!detail) {
            return;
        }
        function outside(event: PointerEvent) {
            if (!shelf.current?.contains(event.target as Node)) {
                setDetail(null);
            }
        }
        document.addEventListener("pointerdown", outside);
        return () => {
            document.removeEventListener("pointerdown", outside);
        };
    }, [detail]);

    if (!visible) {
        return null;
    }
    const slots = session.slots.map((offer, index) =>
        offer ? (
            <Goods
                key={index}
                offer={offer}
                frozen={session.frozen}
                blocked={purchaseBlock(session, offer, owned, space)}
                inspect={() => {
                    setDetail(detail === offer ? null : offer);
                    setError("");
                }}
                buy={() => {
                    void buy(index);
                }}
            />
        ) : (
            <span key={index} class="shop-empty" aria-label="空货位" />
        ),
    );

    return (
        <>
            <Preparation
                controller={controller}
                dragging={view.draggingCardRef}
                equipment={session.equipment}
                swap={(from, to) => {
                    update((current) => swapEquipment(current, from, to));
                }}
                inspect={setDetail}
            />
            <div
                ref={shelf}
                class={`shop${collapsed ? " is-collapsed" : ""}`}
                aria-label="调度中心"
                aria-busy={busy}
            >
                {detail && (
                    <Details
                        offer={detail}
                        close={() => {
                            setDetail(null);
                        }}
                    />
                )}
                {error && (
                    <span role="alert" class="shop-error">
                        {error}
                    </span>
                )}
                <div class="shop-controls">
                    <span class="shop-remaining">
                        剩余可放置角色 <b>{view.slotsRemaining ?? "∞"}</b>
                    </span>
                    <button
                        class="shop-freeze"
                        disabled={busyBoard}
                        aria-pressed={session.frozen}
                        onClick={toggleFreeze}
                    >
                        <Artwork
                            kind="theme"
                            id={session.frozen ? "frozen_icon2" : "frozen_icon"}
                        />
                        {session.frozen ? "解冻" : "冻结"}
                        <kbd>S</kbd>
                    </button>
                    <button
                        class="shop-refresh"
                        disabled={busyBoard || session.funds < refreshPrice}
                        onClick={reroll}
                    >
                        <Artwork kind="theme" id="refresh_icon" />
                        刷新
                        <Price value={refreshPrice} />
                        <kbd>D</kbd>
                    </button>
                </div>
                {!collapsed && (
                    <div class="shop-shelf">
                        <button
                            class="shop-upgrade"
                            title={`商店等级 ${level}`}
                            disabled={
                                busyBoard || upgradePrice === null || session.funds < upgradePrice
                            }
                            onClick={() => {
                                update(upgrade);
                            }}
                        >
                            {upgradePrice !== null && <Price value={upgradePrice} />}
                            <span>
                                LEVEL<b>{numerals[level]}</b>
                            </span>
                            {upgradePrice === null ? "已满级" : "升级"}
                        </button>
                        <div
                            class="shop-stock"
                            style={{
                                gridTemplateColumns: `repeat(${slots.length}, minmax(0, 1fr))`,
                            }}
                        >
                            {slots.slice(operatorCount)}
                            {slots.slice(0, operatorCount)}
                        </div>
                    </div>
                )}
                <button class="shop-wallet" aria-expanded={!collapsed} onClick={hide}>
                    <span class="shop-funds">
                        <i aria-hidden="true" />
                        <strong>{session.funds}</strong>
                    </span>
                    <Artwork kind="theme" id={collapsed ? "bg_close" : "bg_open"} />
                    <svg viewBox="0 0 50 55" aria-hidden="true">
                        <path d="M8 20h34l-3 23H11zM14 20v-4a11 11 0 0 1 22 0v4M20 31l5-5 5 5-5 5z" />
                    </svg>
                    <span>
                        {collapsed ? "调度中心" : "收起"} <kbd>X</kbd>
                    </span>
                </button>
            </div>
        </>
    );
}
