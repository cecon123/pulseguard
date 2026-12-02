// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {PulseGuardVault} from "../src/PulseGuardVault.sol";
import {PulseGuardReactor} from "../src/PulseGuardReactor.sol";
import {IReactive, ISystemContract, IPayable} from "../src/reactive/ReactiveOmniBase.sol";

interface Vm {
    function etch(address target, bytes calldata code) external;
    function prank(address msgSender) external;
    function warp(uint256 newTimestamp) external;
    function roll(uint256 newHeight) external;
    function expectRevert(bytes calldata revertData) external;
    function expectRevert(bytes4 selector) external;
    function deal(address who, uint256 newBalance) external;
}

/// @notice Mock Reactive Omni SYSTEM contract etched at 0x8888...8888 for deterministic end-to-end testing.
contract MockOmniSystem is ISystemContract {
    struct Sub {
        uint256 chainId;
        address contractAddr;
        uint256 topic0;
    }

    Sub[] public subscriptions;
    CallbackConfiguration_V_1_0[] public callbacks;

    receive() external payable {}

    function debt(address) external pure returns (uint256) {
        return 0;
    }

    function subscribe(uint256 chainId_, address contract_, uint256 topic0_, uint256, uint256, uint256) external {
        subscriptions.push(Sub(chainId_, contract_, topic0_));
    }

    function unsubscribe(uint256, address, uint256, uint256, uint256, uint256) external {}

    function requestCallback(CallbackVersion, bytes memory) external {}

    function requestCallbackV_1_0(CallbackConfiguration_V_1_0 memory config_) external {
        callbacks.push(config_);
    }

    function subCount() external view returns (uint256) {
        return subscriptions.length;
    }

    function callbackCount() external view returns (uint256) {
        return callbacks.length;
    }

    function getCallback(uint256 idx) external view returns (CallbackConfiguration_V_1_0 memory) {
        return callbacks[idx];
    }
}

contract MockCallbackProxy is IPayable {
    receive() external payable {}
    function debt(address) external pure returns (uint256) {
        return 0;
    }

    /// @notice Simulates Reactive Signer injecting `reactiveSender` into the first 32-byte arg slot of `payload`.
    function deliverCallback(address target, address reactiveSender, bytes calldata payload) external {
        bytes memory patched = new bytes(payload.length);
        for (uint256 i = 0; i < payload.length; i++) {
            patched[i] = payload[i];
        }
        bytes32 senderWord = bytes32(uint256(uint160(reactiveSender)));
        for (uint256 i = 0; i < 32; i++) {
            patched[4 + i] = senderWord[i];
        }
        (bool ok, bytes memory ret) = target.call(patched);
        if (!ok) {
            assembly {
                revert(add(ret, 32), mload(ret))
            }
        }
    }
}

contract PulseGuardTest {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    address private constant SYSTEM_ADDR = 0x8888888888888888888888888888888888888888;
    uint256 private constant BASE_SEPOLIA = 84532;

    MockOmniSystem private sys;
    MockCallbackProxy private proxy;
    PulseGuardReactor private reactor;
    PulseGuardVault private vault;

    function setUp() public {
        MockOmniSystem impl = new MockOmniSystem();
        vm.etch(SYSTEM_ADDR, address(impl).code);
        sys = MockOmniSystem(payable(SYSTEM_ADDR));
        proxy = new MockCallbackProxy();

        reactor = new PulseGuardReactor();
        vault = new PulseGuardVault(IPayable(payable(address(proxy))), address(reactor), 3200_00000000);
        reactor.configureAndSubscribe(BASE_SEPOLIA, address(vault), 350_000);
        vm.warp(1_760_000_000);
    }

    function _deliverLog(uint256 topic0, uint256 topic1, bytes memory data) internal {
        IReactive.LogRecord memory rec = IReactive.LogRecord({
            chainId: BASE_SEPOLIA,
            contractAddress: address(vault),
            topic0: topic0,
            topic1: topic1,
            topic2: 0,
            topic3: 0,
            data: data,
            blockNumber: block.number,
            opCode: 3,
            blockHash: 0,
            txHash: 1,
            logIndex: 0
        });
        vm.prank(SYSTEM_ADDR);
        reactor.react(rec);
    }

    function testConfigureRegistersThreeOmniSubscriptions() public view {
        require(sys.subCount() == 3, "expected 3 subscriptions");
        PulseGuardReactor.ReactorOverview memory ov = reactor.getReactorOverview();
        require(ov.subscribed && ov.vaultAddress == address(vault), "not configured");
    }

    function testFullStopLossLoopAndLatencyMeasurement() public {
        // 1. User arms a Stop-Loss at $3,050 on Base Sepolia
        uint256 pid = vault.armPosition("ETH/USDC Stop-Loss", PulseGuardVault.ActionType.STOP_LOSS, 3050_00000000, 2 ether);
        _deliverLog(
            reactor.POSITION_ARMED_TOPIC0(),
            pid,
            abi.encode(uint8(0), uint256(3050_00000000), uint256(2 ether), uint64(block.timestamp))
        );
        require(reactor.getReactorOverview().activeRuleCount == 1, "rule not synced");

        // 2. Non-breaching tick at $3,120 does NOT fire callback
        uint64 t1 = uint64(block.timestamp);
        uint256 tick1 = vault.pushMarketTick(3120_00000000);
        _deliverLog(reactor.MARKET_TICK_TOPIC0(), tick1, abi.encode(uint256(3120_00000000), int256(-250), t1));
        require(sys.callbackCount() == 0, "unexpected callback");

        // 3. Flash shock to $2,990 breaches Stop-Loss
        vm.warp(t1 + 10);
        uint64 shockTs = uint64(block.timestamp);
        uint256 tick2 = vault.pushMarketTick(2990_00000000);

        // Hop 2: Reactive Omni reacts in 1s and calls SYSTEM.requestCallbackV_1_0
        vm.warp(shockTs + 1);
        _deliverLog(reactor.MARKET_TICK_TOPIC0(), tick2, abi.encode(uint256(2990_00000000), int256(-416), shockTs));
        require(sys.callbackCount() == 1, "callback not requested");

        // Hop 3: Callback Proxy delivers callback on Base Sepolia 2s after shock
        vm.warp(shockTs + 2);
        vm.roll(block.number + 10); // ~10 Base Sepolia 200ms blocks
        ISystemContract.CallbackConfiguration_V_1_0 memory cb = sys.getCallback(0);
        require(cb.chainId == BASE_SEPOLIA && cb.recipient == address(vault), "bad callback target");
        proxy.deliverCallback(cb.recipient, address(reactor), cb.payload);

        PulseGuardVault.VaultOverview memory ov = vault.getOverview();
        require(ov.executedPositions == 1, "not executed");
        require(ov.avgLatencySeconds == 2, "wrong latency");
        require(reactor.getReactorOverview().activeRuleCount == 0, "rule still active");
    }

    function testTakeProfitAndCancelDisarm() public {
        uint256 tpId = vault.armPosition("ETH/USDC Take-Profit", PulseGuardVault.ActionType.TAKE_PROFIT, 3400_00000000, 1 ether);
        uint256 cancelId = vault.armPosition("Cancelled Stop", PulseGuardVault.ActionType.STOP_LOSS, 3100_00000000, 1 ether);

        _deliverLog(reactor.POSITION_ARMED_TOPIC0(), tpId, abi.encode(uint8(1), uint256(3400_00000000), uint256(1 ether), uint64(block.timestamp)));
        _deliverLog(reactor.POSITION_ARMED_TOPIC0(), cancelId, abi.encode(uint8(0), uint256(3100_00000000), uint256(1 ether), uint64(block.timestamp)));

        vault.cancelPosition(cancelId);
        _deliverLog(reactor.POSITION_CANCELLED_TOPIC0(), cancelId, "");

        uint64 ts = uint64(block.timestamp);
        uint256 tick = vault.pushMarketTick(3450_00000000);
        _deliverLog(reactor.MARKET_TICK_TOPIC0(), tick, abi.encode(uint256(3450_00000000), int256(781), ts));
        require(sys.callbackCount() == 1, "tp should trigger once");

        proxy.deliverCallback(address(vault), address(reactor), sys.getCallback(0).payload);
        require(vault.getOverview().executedPositions == 1, "tp exec failed");
    }

    function testUnauthorizedCallbackReverts() public {
        uint256 pid = vault.armPosition("Protected", PulseGuardVault.ActionType.LIQUIDATION_SHIELD, 3000_00000000, 1 ether);

        // 1. Direct call bypassing Callback Proxy reverts NotAuthorized
        vm.expectRevert(abi.encodeWithSignature("NotAuthorized(address,address)", address(this), address(proxy)));
        vault.executeProtection(address(reactor), pid, 1, 3000_00000000, uint64(block.timestamp));

        // 2. Call through Callback Proxy from forged reactive contract reverts CallbackNotAuthorized
        address attackerReactor = address(0xBEEF);
        bytes memory payload = abi.encodeWithSignature(
            "executeProtection(address,uint256,uint256,uint256,uint64)",
            address(0),
            pid,
            1,
            3000_00000000,
            uint64(block.timestamp)
        );
        vm.expectRevert(abi.encodeWithSignature("CallbackNotAuthorized(address,address)", attackerReactor, address(reactor)));
        proxy.deliverCallback(address(vault), attackerReactor, payload);
    }

    function testFuzz_TriggerDirectionAccuracy(uint256 rawPrice) public {
        uint256 price = (rawPrice % 4000_00000000) + 1000_00000000;
        uint256 slId = vault.armPosition("Fuzz SL", PulseGuardVault.ActionType.STOP_LOSS, 2800_00000000, 1 ether);
        _deliverLog(reactor.POSITION_ARMED_TOPIC0(), slId, abi.encode(uint8(0), uint256(2800_00000000), uint256(1 ether), uint64(block.timestamp)));

        uint256 tick = vault.pushMarketTick(price);
        _deliverLog(reactor.MARKET_TICK_TOPIC0(), tick, abi.encode(price, int256(0), uint64(block.timestamp)));

        if (price <= 2800_00000000) {
            require(sys.callbackCount() == 1, "should have triggered");
        } else {
            require(sys.callbackCount() == 0, "should not have triggered");
        }
    }
}
