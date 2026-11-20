const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("CertiChain", function () {
  async function deployed() {
    const [admin, issuer, outsider, nextAdmin] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("CertiChain");
    const contract = await Factory.deploy(admin.address);
    await contract.waitForDeployment();
    return { contract, admin, issuer, outsider, nextAdmin };
  }

  it("issues and verifies a certificate", async function () {
    const { contract } = await deployed();
    const hash = ethers.keccak256(ethers.toUtf8Bytes("pdf"));
    await expect(contract.issueCertificate("CERT-1", hash)).to.emit(contract, "CertificateIssued");
    expect(await contract.verifyCertificate("CERT-1", hash)).to.equal(1);
    expect(await contract.verifyCertificate("CERT-1", ethers.ZeroHash)).to.equal(2);
  });

  it("rejects duplicate IDs and unauthorized issuers", async function () {
    const { contract, outsider } = await deployed();
    const hash = ethers.keccak256(ethers.toUtf8Bytes("pdf"));
    await contract.issueCertificate("CERT-1", hash);
    await expect(contract.issueCertificate("CERT-1", hash)).to.be.revertedWith("Certificate already exists");
    await expect(contract.connect(outsider).issueCertificate("CERT-2", hash)).to.be.reverted;
  });

  it("revokes permanently and supports administrator transfer", async function () {
    const { contract, nextAdmin } = await deployed();
    const hash = ethers.keccak256(ethers.toUtf8Bytes("pdf"));
    await contract.issueCertificate("CERT-1", hash);
    await expect(contract.revokeCertificate("CERT-1")).to.emit(contract, "CertificateRevoked");
    expect(await contract.verifyCertificate("CERT-1", hash)).to.equal(3);
    await expect(contract.transferAdministrator(nextAdmin.address)).to.not.be.reverted;
    await expect(contract.connect(nextAdmin).issueCertificate("CERT-2", hash)).to.not.be.reverted;
  });
});
