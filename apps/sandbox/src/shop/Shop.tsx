import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { shopCatalog } from "virtual:sandbox-shop";
import { Artwork } from "../Artwork.js";
import type { OperatorSelection } from "../catalog.js";
import { Details, Goods, nameOf, Price } from "./Goods.js";
import {
    openShop,
    purchase,
    purchaseBlock,
    refresh,
    restock,
    selection,
    upgrade,
    type Offer,
    type ShopSession,
} from "./session.js";
import "./shop.css";

interface ShopProps {
    readonly seed: number;
    readonly started: boolean;
    readonly open: boolean;
    readonly close: () => void;
    readonly apply: (squad: readonly OperatorSelection[]) => Promise<void>;
}

function Inventory({
    title,
    capacity,
    offers,
    inspect,
}: {
    title: string;
    capacity: number;
    offers: readonly Offer[];
    inspect: (offer: Offer) => void;
}) {
    return (
        <div class="shop-inventory">
            <div>
                {title} <b>{offers.length}</b> / {capacity}
            </div>
            <div>
                {Array.from({ length: capacity }, (_, i) => {
                    const offer = offers[i];
                    if (!offer) {
                        return <span key={i} />;
                    }
                    return (
                        <button
                            key={i}
                            class={`tier-${offer.tier}`}
                            title={nameOf(offer)}
                            aria-label={`${title} · ${nameOf(offer)}`}
                            onClick={() => {
                                inspect(offer);
                            }}
                        >
                            {"operatorId" in offer ? (
                                <Artwork kind="avatar" id={offer.operatorId} />
                            ) : (
                                <Artwork kind="item" id={offer.iconId} />
                            )}
                            <span>{nameOf(offer).slice(0, 2)}</span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

export function Shop({ seed, started, open, close, apply }: ShopProps) {
    const [session, setSession] = useState(() => openShop(seed));
    useEffect(() => {
        if (started) {
            setSession(restock);
        }
    }, [started]);
    if (!open) {
        return null;
    }

    return (
        <Panel
            session={session}
            change={setSession}
            reset={() => {
                setSession(openShop(seed));
            }}
            close={close}
            apply={apply}
        />
    );
}

interface PanelProps extends Pick<ShopProps, "close" | "apply"> {
    readonly session: ShopSession;
    readonly change: (next: ShopSession) => void;
    readonly reset: () => void;
}

function Panel({ session, change, reset, close, apply }: PanelProps) {
    const dialog = useRef<HTMLDialogElement>(null);
    const [selected, setSelected] = useState<number | Offer | null>(null);
    const [confirmReset, setConfirmReset] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const { slots, recruits, equipment, funds, frozen } = session;
    const detail = typeof selected === "number" ? slots[selected] : selected;
    const { level, upgradePrice } = session.level;
    const { refreshPrice, benchSize, equipmentSlots } = shopCatalog;

    useLayoutEffect(() => {
        const panel = dialog.current!;
        panel.showModal();
        return () => {
            panel.close();
        };
    }, []);

    function inspect(target: number | Offer | null) {
        setSelected(target);
        setConfirmReset(false);
        setError("");
    }

    function update(next: ShopSession) {
        if (next === session) {
            return;
        }
        inspect(null);
        change(next);
    }

    async function deploy() {
        setSaving(true);
        try {
            await apply(recruits.map(selection));
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : String(reason));
            setSaving(false);
        }
    }

    return (
        <dialog
            ref={dialog}
            class="shop"
            aria-labelledby="shop-title"
            onCancel={(event) => {
                event.preventDefault();
                if (!saving) {
                    close();
                }
            }}
            onClick={(event) => {
                if (!saving && event.target === event.currentTarget) {
                    close();
                }
            }}
        >
            <fieldset disabled={saving}>
                {detail && <Details offer={detail} />}
                <div class="shop-bench">
                    <Inventory
                        title="候补区"
                        capacity={benchSize}
                        offers={recruits}
                        inspect={inspect}
                    />
                    <Inventory
                        title="装备区"
                        capacity={equipmentSlots}
                        offers={equipment}
                        inspect={inspect}
                    />
                    <div class="shop-apply">
                        <button
                            onClick={() => {
                                void deploy();
                            }}
                            disabled={!recruits.length}
                        >
                            {saving ? "正在布阵…" : "带入布阵 ›"}
                        </button>
                        <small>替换当前编队并自动布阵</small>
                    </div>
                </div>
                <div class="shop-tools">
                    <h2 id="shop-title">调度中心</h2>
                    <span role="status">
                        {error ||
                            (frozen
                                ? "下次战后保留未购商品，主动刷新会解冻"
                                : "点选查看详情，再次点击购买")}
                    </span>
                    <button
                        class="shop-reset"
                        onClick={() => {
                            inspect(null);
                            if (confirmReset) {
                                reset();
                            } else {
                                setConfirmReset(true);
                            }
                        }}
                    >
                        {confirmReset ? "确认清空并重置" : "重置商店"}
                    </button>
                    <button
                        class="shop-freeze"
                        aria-pressed={frozen}
                        title="保留未购商品至下一次战后补货"
                        onClick={() => {
                            update({ ...session, frozen: !frozen });
                        }}
                    >
                        <Artwork kind="shop" id="shopPanel/frozen_icon" />
                        {frozen ? "解冻" : "冻结"}
                    </button>
                    <button
                        class="shop-refresh"
                        disabled={funds < refreshPrice}
                        onClick={() => {
                            update(refresh(session));
                        }}
                    >
                        <Artwork kind="shop" id="shopPanel/refresh_icon" />
                        刷新 <Price value={refreshPrice} />
                    </button>
                </div>
                <div class="shop-shelf">
                    <button
                        class={`shop-level tier-${level}`}
                        disabled={upgradePrice === null || funds < upgradePrice}
                        title="解锁更高阶商品，新栏位在下次刷新或补货时填充"
                        onClick={() => {
                            update(upgrade(session));
                        }}
                    >
                        <Artwork kind="shop" id="shopPanel/icon" />
                        <strong>
                            LV.<b>{level}</b>
                        </strong>
                        <span>
                            {upgradePrice === null ? (
                                "已满级"
                            ) : (
                                <>
                                    升级 <Price value={upgradePrice} />
                                </>
                            )}
                        </span>
                    </button>
                    <div class="shop-stock">
                        {slots.map((offer, index) =>
                            offer ? (
                                <Goods
                                    key={index}
                                    offer={offer}
                                    selected={selected === index}
                                    frozen={frozen}
                                    blocked={purchaseBlock(session, offer)}
                                    inspect={() => {
                                        inspect(index);
                                    }}
                                    buy={() => {
                                        update(purchase(session, index));
                                    }}
                                />
                            ) : (
                                <div key={index} class="shop-empty">
                                    待补货
                                </div>
                            ),
                        )}
                    </div>
                    <div class="shop-funds">
                        <span>调度资金</span>
                        <strong aria-live="polite">
                            <Price value={funds} />
                        </strong>
                        <button onClick={close}>
                            收起 <b>⌄</b>
                        </button>
                    </div>
                </div>
            </fieldset>
        </dialog>
    );
}
