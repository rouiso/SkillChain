const hre = require("hardhat");

async function main() {
  const Provider = await hre.ethers.getContractFactory("TrainingProvider");
  const provider = await Provider.deploy();
  await provider.waitForDeployment();

  const Badge = await hre.ethers.getContractFactory("SkillBadge");
  const badge = await Badge.deploy(await provider.getAddress());
  await badge.waitForDeployment();

  console.log("Network:", hre.network.name);
  console.log("TrainingProvider:", await provider.getAddress());
  console.log("SkillBadge:", await badge.getAddress());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
