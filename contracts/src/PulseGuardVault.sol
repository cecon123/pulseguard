// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {AbstractCallback, IPayable} from "./reactive/ReactiveOmniBase.sol";

/// @title PulseGuardVault
/// @notice Origin & Callback contract on Base Sepolia (200ms Denim blocks).
/// Users arm Stop-Loss, Take-Profit, or Liquidation-Shield positions, market
/// shocks emit `MarketTick` events, and Reactive Omni delivers verified
/// `executeProtection` callbacks back on-chain with exact timestamp latency
/// telemetry.
contract PulseGuardVault is AbstractCallback {
    enum ActionType {
        STOP_LOSS,
        TAKE_PROFIT,
        LIQUIDATION_SHIELD
    }

    enum PositionStatus {
        ARMED,
        EXECUTED,
        CANCELLED
    }

    struct Position {
        uint256 id;
        address owner;
        string label;
        ActionType actionType;
        PositionStatus status;
        uint256 notionalWei;
        uint256 entryPriceE8;
        uint256 triggerPriceE8;
        uint64 armedAt;
        uint64 executedAt;
        uint256 executedPriceE8;
        uint256 originTickId;
        uint64 originTimestamp;
        uint64 latencySeconds;
        uint256 originBlock;
        uint256 callbackBlock;
    }

    struct TickRecord {
        uint256 tickId;
        uint256 priceE8;
        int256 deltaBps;
        uint64 timestamp;
        uint256 blockNumber;
    }

    struct ExecutionRecord {
        uint256 positionId;
        uint256 originTickId;
        ActionType actionType;
        uint256 triggerPriceE8;
        uint256 fillPriceE8;
        uint64 originTimestamp;
        uint64 callbackTimestamp;
        uint64 latencySeconds;
        uint256 originBlock;
        uint256 callbackBlock;
    }

    struct VaultOverview {
        address admin;
        address callbackProxy;
        address reactiveSender;
        uint256 currentPriceE8;
        uint256 totalTicks;
        uint256 totalPositions;
        uint256 armedPositions;
        uint256 executedPositions;
        uint256 avgLatencySeconds;
        uint256 callbackReserveWei;
    }

    error Unauthorized();
    error InvalidPrice();
    error InvalidPosition();
    error PositionNotArmed(uint256 positionId);

    event MarketTick(
        uint256 indexed tickId,
        uint256 priceE8,
        int256 deltaBps,
        uint64 originTimestamp
    );

    event PositionArmed(
        uint256 indexed positionId,
        address indexed owner,
        uint8 actionType,
        uint256 triggerPriceE8,
        uint256 notionalWei,
        uint64 armedAt
    );

    event PositionCancelled(uint256 indexed positionId);

    event ProtectionExecuted(
        uint256 indexed positionId,
        uint256 indexed originTickId,
        uint8 actionType,
        uint256 triggerPriceE8,
        uint256 fillPriceE8,
        uint64 originTimestamp,
        uint64 callbackTimestamp,
        uint64 latencySeconds
    );

    address public immutable admin;
    uint256 public currentPriceE8;

    uint256 private _nextPositionId = 1;
    uint256 private _nextTickId = 1;
    uint256 private _totalLatencySum;

    mapping(uint256 => Position) private _positions;
    mapping(uint256 => uint256) private _tickBlock;
    TickRecord[] private _ticks;
    ExecutionRecord[] private _executions;

    constructor(
        IPayable callbackProxy_,
        address reactiveSender_,
        uint256 initialPriceE8_
    ) payable AbstractCallback(callbackProxy_, reactiveSender_) {
        if (initialPriceE8_ == 0) revert InvalidPrice();
        admin = msg.sender;
        currentPriceE8 = initialPriceE8_;
        _recordTick(initialPriceE8_, 0);
    }

    /// @notice Arms a new automated protection position. Emits `PositionArmed`
    /// which PulseGuardReactor mirrors into Reactive Omni state.
    function armPosition(
        string calldata label,
        ActionType actionType,
        uint256 triggerPriceE8,
        uint256 notionalWei
    ) external returns (uint256 positionId) {
        if (triggerPriceE8 == 0) revert InvalidPrice();
        positionId = _nextPositionId++;
        uint64 nowTs = uint64(block.timestamp);

        _positions[positionId] = Position({
            id: positionId,
            owner: msg.sender,
            label: label,
            actionType: actionType,
            status: PositionStatus.ARMED,
            notionalWei: notionalWei > 0 ? notionalWei : 1 ether,
            entryPriceE8: currentPriceE8,
            triggerPriceE8: triggerPriceE8,
            armedAt: nowTs,
            executedAt: 0,
            executedPriceE8: 0,
            originTickId: 0,
            originTimestamp: 0,
            latencySeconds: 0,
            originBlock: 0,
            callbackBlock: 0
        });

        emit PositionArmed(positionId, msg.sender, uint8(actionType), triggerPriceE8, notionalWei > 0 ? notionalWei : 1 ether, nowTs);
    }

    /// @notice Cancels an armed position. Emits `PositionCancelled` so Reactive Omni disarms it.
    function cancelPosition(uint256 positionId) external {
        Position storage p = _positions[positionId];
        if (p.id == 0) revert InvalidPosition();
        if (msg.sender != p.owner && msg.sender != admin) revert Unauthorized();
        if (p.status != PositionStatus.ARMED) revert PositionNotArmed(positionId);
        p.status = PositionStatus.CANCELLED;
        emit PositionCancelled(positionId);
    }

    /// @notice Publishes a live market price update (swap/shock) on Base Sepolia.
    /// Emits `MarketTick` which triggers PulseGuardReactor on Reactive Omni.
    function pushMarketTick(uint256 newPriceE8) external returns (uint256 tickId) {
        if (newPriceE8 == 0) revert InvalidPrice();
        int256 deltaBps = int256(((int256(newPriceE8) - int256(currentPriceE8)) * 10_000) / int256(currentPriceE8));
        currentPriceE8 = newPriceE8;
        return _recordTick(newPriceE8, deltaBps);
    }

    /// @notice Authorized Reactive Omni callback delivered by Base Sepolia Callback Proxy.
    /// Enforces BOTH `onlyServiceProvider` (proxy) and `onlyCallbackSender` (PulseGuardReactor).
    function executeProtection(
        address reactiveSender_,
        uint256 positionId,
        uint256 originTickId,
        uint256 triggerPriceE8,
        uint64 originTimestamp
    ) external onlyServiceProvider onlyCallbackSender(reactiveSender_) {
        Position storage p = _positions[positionId];
        if (p.id == 0 || p.status != PositionStatus.ARMED) {
            return;
        }

        uint64 cbTs = uint64(block.timestamp);
        uint64 latency = cbTs >= originTimestamp ? cbTs - originTimestamp : 0;
        uint256 originBlk = _tickBlock[originTickId];

        p.status = PositionStatus.EXECUTED;
        p.executedAt = cbTs;
        p.executedPriceE8 = currentPriceE8;
        p.originTickId = originTickId;
        p.originTimestamp = originTimestamp;
        p.latencySeconds = latency;
        p.originBlock = originBlk;
        p.callbackBlock = block.number;

        _totalLatencySum += latency;
        _executions.push(
            ExecutionRecord({
                positionId: positionId,
                originTickId: originTickId,
                actionType: p.actionType,
                triggerPriceE8: triggerPriceE8,
                fillPriceE8: currentPriceE8,
                originTimestamp: originTimestamp,
                callbackTimestamp: cbTs,
                latencySeconds: latency,
                originBlock: originBlk,
                callbackBlock: block.number
            })
        );

        emit ProtectionExecuted(
            positionId,
            originTickId,
            uint8(p.actionType),
            triggerPriceE8,
            currentPriceE8,
            originTimestamp,
            cbTs,
            latency
        );
    }

    /// @notice Settles any callback debt owed to Base Sepolia Callback Proxy.
    function coverDebt() external {
        _coverDebt();
    }

    function _recordTick(uint256 priceE8, int256 deltaBps) internal returns (uint256 tickId) {
        tickId = _nextTickId++;
        uint64 ts = uint64(block.timestamp);
        _tickBlock[tickId] = block.number;
        _ticks.push(
            TickRecord({
                tickId: tickId,
                priceE8: priceE8,
                deltaBps: deltaBps,
                timestamp: ts,
                blockNumber: block.number
            })
        );
        emit MarketTick(tickId, priceE8, deltaBps, ts);
    }

    // --- Direct View Getters (Zero eth_getLogs dependency) ---

    function getOverview() external view returns (VaultOverview memory) {
        uint256 total = _nextPositionId - 1;
        uint256 armed = 0;
        uint256 execCount = _executions.length;
        for (uint256 i = 1; i <= total; i++) {
            if (_positions[i].status == PositionStatus.ARMED) armed++;
        }
        return VaultOverview({
            admin: admin,
            callbackProxy: address(_SERVICE_PROVIDER),
            reactiveSender: _CALLBACK_SENDER,
            currentPriceE8: currentPriceE8,
            totalTicks: _ticks.length,
            totalPositions: total,
            armedPositions: armed,
            executedPositions: execCount,
            avgLatencySeconds: execCount > 0 ? _totalLatencySum / execCount : 0,
            callbackReserveWei: address(this).balance
        });
    }

    function getPositions() external view returns (Position[] memory list) {
        uint256 total = _nextPositionId - 1;
        list = new Position[](total);
        for (uint256 i = 0; i < total; i++) {
            list[i] = _positions[i + 1];
        }
    }

    function getTicks(uint256 limit) external view returns (TickRecord[] memory list) {
        uint256 n = _ticks.length;
        if (n == 0 || limit == 0) return new TickRecord[](0);
        uint256 count = n < limit ? n : limit;
        uint256 start = n - count;
        list = new TickRecord[](count);
        for (uint256 i = 0; i < count; i++) {
            list[i] = _ticks[start + i];
        }
    }

    function getExecutions() external view returns (ExecutionRecord[] memory) {
        return _executions;
    }
}
