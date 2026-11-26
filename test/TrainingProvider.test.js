const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("TrainingProvider", function () {
  async function deployProvider() {
    const [admin, provider, other] = await ethers.getSigners();
    const TrainingProvider = await ethers.getContractFactory("TrainingProvider");
    const trainingProvider = await TrainingProvider.deploy();
    return { trainingProvider, admin, provider, other };
  }

  it("allows only the administrator to authorize and deactivate providers", async function () {
    const { trainingProvider, provider, other } = await deployProvider();

    await expect(trainingProvider.registerProvider(provider.address))
      .to.emit(trainingProvider, "ProviderRegistered")
      .withArgs(provider.address);
    expect(await trainingProvider.isAuthorizedProvider(provider.address)).to.equal(true);

    await expect(
      trainingProvider.connect(other).removeProvider(provider.address)
    ).to.be.revertedWithCustomError(trainingProvider, "OwnableUnauthorizedAccount");

    await expect(trainingProvider.removeProvider(provider.address))
      .to.emit(trainingProvider, "ProviderRemoved")
      .withArgs(provider.address);
    expect(await trainingProvider.isAuthorizedProvider(provider.address)).to.equal(false);
  });

  it("rejects zero addresses and duplicate or inactive provider changes", async function () {
    const { trainingProvider, provider } = await deployProvider();

    await expect(trainingProvider.registerProvider(ethers.ZeroAddress))
      .to.be.revertedWith("Invalid provider address");
    await expect(trainingProvider.removeProvider(provider.address))
      .to.be.revertedWith("Provider is not authorized");

    await trainingProvider.registerProvider(provider.address);
    await expect(trainingProvider.registerProvider(provider.address))
      .to.be.revertedWith("Provider already authorized");
  });
});
