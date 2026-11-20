const hre = require("hardhat");

async function main() {
  const [administrator] = await hre.ethers.getSigners();
  const factory = await hre.ethers.getContractFactory("CertiChain");
  const contract = await factory.deploy(administrator.address);
  await contract.waitForDeployment();
  console.log(`CertiChain deployed to ${await contract.getAddress()}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
