// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";

contract TrainingProvider is Ownable {
    mapping(address => bool) private authorizedProviders;

    event ProviderRegistered(address indexed provider);
    event ProviderRemoved(address indexed provider);

    constructor() Ownable(msg.sender) {}

    function registerProvider(address provider) external onlyOwner {
        require(provider != address(0), "Invalid provider address");
        require(!authorizedProviders[provider], "Provider already authorized");

        authorizedProviders[provider] = true;
        emit ProviderRegistered(provider);
    }

    function removeProvider(address provider) external onlyOwner {
        require(authorizedProviders[provider], "Provider is not authorized");

        authorizedProviders[provider] = false;
        emit ProviderRemoved(provider);
    }

    function isAuthorizedProvider(address provider) external view returns (bool) {
        return authorizedProviders[provider];
    }
}
