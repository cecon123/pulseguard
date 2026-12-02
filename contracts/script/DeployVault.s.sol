// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {PulseGuardVault} from "../src/PulseGuardVault.sol";
import {IPayable} from "../src/reactive/ReactiveOmniBase.sol";

interface Vm {
    function envUint(string calldata) external returns (uint256);
    function envAddress(string calldata) external returns (address);
    function startBroadcast(uint256) external;
    function stopBroadcast() external;
}

/// @notice Step 2: Deploy PulseGuardVault on Base Sepolia (84532), wired to Base Sepolia Callback Proxy
/// and the deployed PulseGuardReactor on Reactive Lasna (5318007), funded with callback ETH reserve.
contract DeployVault {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    address public constant BASE_SEPOLIA_CALLBACK_PROXY = 0x476F44b11F5C942c58f4c8E3d0300E5710743585;

    function run() external returns (PulseGuardVault vault) {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        address reactorAddr = vm.envAddress("REACTOR_ADDRESS");

        vm.startBroadcast(pk);
        vault = new PulseGuardVault{value: 0.005 ether}(
            IPayable(payable(BASE_SEPOLIA_CALLBACK_PROXY)),
            reactorAddr,
            3200_00000000 // $3,200.00 initial ETH/USDC reference price
        );
        vm.stopBroadcast();
    }
}
