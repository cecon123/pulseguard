// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {AbstractReactive, IReactive, ISystemContract} from "./reactive/ReactiveOmniBase.sol";

/// @title PulseGuardReactor
/// @notice Reactive Omni contract deployed on Reactive Lasna (Chain ID 5318007).
/// Subscribes to `PositionArmed`, `PositionCancelled`, and `MarketTick` logs on
/// Base Sepolia (84532) and invokes `SYSTEM.requestCallbackV_1_0` within ~1s
/// CometBFT finality whenever a price shock breaches an armed rule.
contract PulseGuardReactor is AbstractReactive {
    uint256 public constant MARKET_TICK_TOPIC0 =
        uint256(keccak256("MarketTick(uint256,uint256,int256,uint64)"));
    uint256 public constant POSITION_ARMED_TOPIC0 =
        uint256(keccak256("PositionArmed(uint256,address,uint8,uint256,uint256,uint64)"));
    uint256 public constant POSITION_CANCELLED_TOPIC0 =
        uint256(keccak256("PositionCancelled(uint256)"));

    struct GuardRule {
        uint256 positionId;
        uint8 actionType; // 0 = STOP_LOSS, 1 = TAKE_PROFIT, 2 = LIQUIDATION_SHIELD
        uint256 triggerPriceE8;
        bool active;
    }

    struct ReactionRecord {
        uint256 id;
        uint256 positionId;
        uint256 originTickId;
        uint256 priceE8;
        uint64 originTimestamp;
        uint64 reactTimestamp;
        uint256 reactBlock;
    }

    struct ReactorOverview {
        address owner;
        uint256 originChainId;
        address vaultAddress;
        uint64 callbackGasLimit;
        bool subscribed;
        uint256 totalTicksProcessed;
        uint256 totalCallbacksRequested;
        uint256 activeRuleCount;
        uint256 lastTickId;
        uint256 lastPriceE8;
        uint64 lastReactTimestamp;
        uint256 reactBalanceWei;
    }

    error Unauthorized();
    error AlreadyConfigured();
    error InvalidConfig();

    event VaultConfigured(uint256 indexed originChainId, address indexed vaultAddress, uint64 callbackGasLimit);
    event RuleSynced(uint256 indexed positionId, uint8 actionType, uint256 triggerPriceE8, bool active);
    event ProtectionCallbackRequested(
        uint256 indexed reactionId,
        uint256 indexed positionId,
        uint256 indexed originTickId,
        uint256 priceE8,
        uint64 originTimestamp,
        uint64 reactTimestamp
    );

    address public immutable owner;
    uint256 public originChainId;
    address public vaultAddress;
    uint64 public callbackGasLimit = 800_000;
    bool public subscribed;

    uint256 public totalTicksProcessed;
    uint256 public totalCallbacksRequested;
    uint256 public lastTickId;
    uint256 public lastPriceE8;
    uint64 public lastReactTimestamp;

    uint256[] private _ruleIds;
    mapping(uint256 => GuardRule) private _rules;
    mapping(uint256 => bool) private _ruleKnown;
    ReactionRecord[] private _reactions;

    constructor() payable {
        owner = msg.sender;
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert Unauthorized();
        _;
    }

    /// @notice Wires this reactor to a deployed PulseGuardVault on Base Sepolia (or Unichain Sepolia)
    /// and registers live event subscriptions on Reactive Omni's SYSTEM contract.
    function configureAndSubscribe(
        uint256 originChainId_,
        address vaultAddress_,
        uint64 callbackGasLimit_
    ) external onlyOwner {
        if (subscribed) revert AlreadyConfigured();
        if (originChainId_ == 0 || vaultAddress_ == address(0) || callbackGasLimit_ < 150_000) {
            revert InvalidConfig();
        }
        originChainId = originChainId_;
        vaultAddress = vaultAddress_;
        callbackGasLimit = callbackGasLimit_;
        subscribed = true;

        SYSTEM.subscribe(
            originChainId_,
            vaultAddress_,
            POSITION_ARMED_TOPIC0,
            REACTIVE_IGNORE,
            REACTIVE_IGNORE,
            REACTIVE_IGNORE
        );
        SYSTEM.subscribe(
            originChainId_,
            vaultAddress_,
            POSITION_CANCELLED_TOPIC0,
            REACTIVE_IGNORE,
            REACTIVE_IGNORE,
            REACTIVE_IGNORE
        );
        SYSTEM.subscribe(
            originChainId_,
            vaultAddress_,
            MARKET_TICK_TOPIC0,
            REACTIVE_IGNORE,
            REACTIVE_IGNORE,
            REACTIVE_IGNORE
        );

        emit VaultConfigured(originChainId_, vaultAddress_, callbackGasLimit_);
    }

    function setCallbackGasLimit(uint64 newGasLimit) external onlyOwner {
        if (newGasLimit < 300_000) revert InvalidConfig();
        callbackGasLimit = newGasLimit;
    }

    /// @inheritdoc IReactive
    function react(LogRecord calldata log_) external override onlySystem {
        if (log_.chainId != originChainId || log_.contractAddress != vaultAddress) {
            return;
        }

        if (log_.topic0 == POSITION_ARMED_TOPIC0) {
            uint256 positionId = log_.topic1;
            (uint8 actionType, uint256 triggerPriceE8,,) = abi.decode(log_.data, (uint8, uint256, uint256, uint64));
            if (!_ruleKnown[positionId]) {
                _ruleKnown[positionId] = true;
                _ruleIds.push(positionId);
            }
            _rules[positionId] = GuardRule({
                positionId: positionId,
                actionType: actionType,
                triggerPriceE8: triggerPriceE8,
                active: true
            });
            emit RuleSynced(positionId, actionType, triggerPriceE8, true);
            return;
        }

        if (log_.topic0 == POSITION_CANCELLED_TOPIC0) {
            uint256 positionId = log_.topic1;
            if (_ruleKnown[positionId]) {
                _rules[positionId].active = false;
                emit RuleSynced(positionId, _rules[positionId].actionType, _rules[positionId].triggerPriceE8, false);
            }
            return;
        }

        if (log_.topic0 == MARKET_TICK_TOPIC0) {
            uint256 tickId = log_.topic1;
            (uint256 priceE8,, uint64 originTimestamp) = abi.decode(log_.data, (uint256, int256, uint64));
            totalTicksProcessed++;
            lastTickId = tickId;
            lastPriceE8 = priceE8;
            lastReactTimestamp = uint64(block.timestamp);

            uint256 n = _ruleIds.length;
            for (uint256 i = 0; i < n; i++) {
                GuardRule storage r = _rules[_ruleIds[i]];
                if (!r.active) continue;

                bool triggered = (r.actionType == 1)
                    ? (priceE8 >= r.triggerPriceE8) // TAKE_PROFIT
                    : (priceE8 <= r.triggerPriceE8); // STOP_LOSS or LIQUIDATION_SHIELD

                if (triggered) {
                    r.active = false;
                    totalCallbacksRequested++;
                    uint256 reactionId = totalCallbacksRequested;

                    bytes memory payload = abi.encodeWithSignature(
                        "executeProtection(address,uint256,uint256,uint256,uint64)",
                        address(0), // Overwritten with PulseGuardReactor address by Reactive Signer
                        r.positionId,
                        tickId,
                        r.triggerPriceE8,
                        originTimestamp
                    );

                    SYSTEM.requestCallbackV_1_0(
                        ISystemContract.CallbackConfiguration_V_1_0({
                            chainId: originChainId,
                            recipient: vaultAddress,
                            gasLimit: callbackGasLimit,
                            payload: payload
                        })
                    );

                    _reactions.push(
                        ReactionRecord({
                            id: reactionId,
                            positionId: r.positionId,
                            originTickId: tickId,
                            priceE8: priceE8,
                            originTimestamp: originTimestamp,
                            reactTimestamp: uint64(block.timestamp),
                            reactBlock: block.number
                        })
                    );

                    emit ProtectionCallbackRequested(
                        reactionId,
                        r.positionId,
                        tickId,
                        priceE8,
                        originTimestamp,
                        uint64(block.timestamp)
                    );
                }
            }
        }
    }

    function coverDebt() external {
        _coverDebt();
    }

    // --- Direct View Getters ---

    function getReactorOverview() external view returns (ReactorOverview memory) {
        uint256 activeCount = 0;
        for (uint256 i = 0; i < _ruleIds.length; i++) {
            if (_rules[_ruleIds[i]].active) activeCount++;
        }
        return ReactorOverview({
            owner: owner,
            originChainId: originChainId,
            vaultAddress: vaultAddress,
            callbackGasLimit: callbackGasLimit,
            subscribed: subscribed,
            totalTicksProcessed: totalTicksProcessed,
            totalCallbacksRequested: totalCallbacksRequested,
            activeRuleCount: activeCount,
            lastTickId: lastTickId,
            lastPriceE8: lastPriceE8,
            lastReactTimestamp: lastReactTimestamp,
            reactBalanceWei: address(this).balance
        });
    }

    function getRules() external view returns (GuardRule[] memory list) {
        list = new GuardRule[](_ruleIds.length);
        for (uint256 i = 0; i < _ruleIds.length; i++) {
            list[i] = _rules[_ruleIds[i]];
        }
    }

    function getReactions() external view returns (ReactionRecord[] memory) {
        return _reactions;
    }
}
