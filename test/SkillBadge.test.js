const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("SkillBadge", function () {
  async function deploySystem() {
    const [admin, provider, learner, otherProvider, verifier] = await ethers.getSigners();
    const Provider = await ethers.getContractFactory("TrainingProvider");
    const trainingProvider = await Provider.deploy();
    await trainingProvider.registerProvider(provider.address);
    await trainingProvider.registerProvider(otherProvider.address);

    const Badge = await ethers.getContractFactory("SkillBadge");
    const skillBadge = await Badge.deploy(await trainingProvider.getAddress());
    const skillId = await skillBadge.connect(provider).addSkill.staticCall(
      "Solidity Programming",
      "Smart contract development",
      "Blockchain"
    );
    await skillBadge.connect(provider).addSkill(
      "Solidity Programming",
      "Smart contract development",
      "Blockchain"
    );
    return { trainingProvider, skillBadge, admin, provider, learner, otherProvider, verifier, skillId };
  }

  it("lets authorized providers register skills and issue uniquely identified badges", async function () {
    const { skillBadge, provider, learner, otherProvider, skillId } = await deploySystem();

    await expect(
      skillBadge.connect(provider).issueBadge(learner.address, skillId)
    ).to.emit(skillBadge, "BadgeIssued").withArgs(1, learner.address, provider.address);

    const badge = await skillBadge.getBadgeDetails(1);
    const skill = await skillBadge.getSkillDetails(skillId);
    expect(badge.student).to.equal(learner.address);
    expect(badge.issuer).to.equal(provider.address);
    expect(badge.skillId).to.equal(skillId);
    expect(badge.exists).to.equal(true);
    expect(skill.name).to.equal("Solidity Programming");
    expect(skill.category).to.equal("Blockchain");
    expect(await skillBadge.getUserBadges(learner.address)).to.deep.equal([1n]);

    await expect(
      skillBadge.connect(otherProvider).issueBadge(learner.address, skillId)
    ).to.be.revertedWith("Skill belongs to another provider");
  });

  it("enforces provider authorization and rejects invalid skills or learners", async function () {
    const { skillBadge, learner, verifier, provider } = await deploySystem();

    await expect(
      skillBadge.connect(verifier).addSkill("Data", "Description", "Data Science")
    ).to.be.revertedWith("Not an authorized provider");
    await expect(skillBadge.connect(provider).addSkill("", "Description", "Blockchain"))
      .to.be.revertedWith("Skill name is required");
    await expect(skillBadge.connect(provider).issueBadge(learner.address, 999))
      .to.be.revertedWith("Skill does not exist");

    const skillId = await skillBadge.connect(provider).addSkill.staticCall("AI", "AI skills", "AI");
    await skillBadge.connect(provider).addSkill("AI", "AI skills", "AI");
    await expect(
      skillBadge.connect(provider).issueBadge(ethers.ZeroAddress, skillId)
    ).to.be.revertedWith("Invalid student address");
  });

  it("allows only the issuing provider to revoke once and reports current validity", async function () {
    const { trainingProvider, skillBadge, provider, learner, otherProvider, verifier, skillId } =
      await deploySystem();
    await skillBadge.connect(provider).issueBadge(learner.address, skillId);

    expect(await skillBadge.connect(verifier).verifyBadge(1)).to.equal(true);
    await expect(skillBadge.connect(otherProvider).revokeBadge(1))
      .to.be.revertedWith("Only the issuing provider can revoke");

    await expect(skillBadge.connect(provider).revokeBadge(1))
      .to.emit(skillBadge, "BadgeRevoked").withArgs(1, provider.address);
    expect(await skillBadge.verifyBadge(1)).to.equal(false);
    await expect(skillBadge.connect(provider).revokeBadge(1))
      .to.be.revertedWith("Badge already revoked");
    expect((await skillBadge.getBadgeDetails(1)).isRevoked).to.equal(true);

    await skillBadge.connect(provider).issueBadge(learner.address, skillId);
    await trainingProvider.removeProvider(provider.address);
    expect(await skillBadge.verifyBadge(2)).to.equal(false);
  });

  it("returns false for a badge ID that has never been issued", async function () {
    const { skillBadge } = await deploySystem();
    expect(await skillBadge.verifyBadge(404)).to.equal(false);
    await expect(skillBadge.getBadgeDetails(404)).to.be.revertedWith("Badge does not exist");
  });

  it("rejects a zero provider contract address", async function () {
    const Badge = await ethers.getContractFactory("SkillBadge");
    await expect(Badge.deploy(ethers.ZeroAddress))
      .to.be.revertedWith("Invalid provider contract");
  });
});
