// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import {PulseGuardReactor} from "../src/PulseGuardReactor.sol";

interface Vm {
    function envUint(string calldata) external returns (uint256);
    function startBroadcast(uint256) external;
    function stopBroadcast() external;
}

/// @notice Step 1: Deploy PulseGuardReactor on Reactive Lasna (5318007) with initial lREACT reserve.
contract DeployReactor {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    function run() external returns (PulseGuardReactor reactor) {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        vm.startBroadcast(pk);
        reactor = new PulseGuardReactor{value: 0.4 ether}();
        vm.stopBroadcast();
    }
}
