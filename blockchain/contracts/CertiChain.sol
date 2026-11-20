// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";

contract CertiChain is AccessControl {
    bytes32 public constant ISSUER_ROLE = keccak256("ISSUER_ROLE");

    enum VerificationResult { NOT_FOUND, VALID, HASH_MISMATCH, REVOKED }

    struct Certificate {
        bytes32 documentHash;
        uint256 issueDate;
        bool exists;
        bool revoked;
    }

    mapping(string => Certificate) private certificates;

    event CertificateIssued(string certificateId, bytes32 documentHash, uint256 issueDate, address indexed issuer);
    event CertificateRevoked(string certificateId, uint256 revokedAt, address indexed issuer);

    constructor(address administrator) {
        _grantRole(DEFAULT_ADMIN_ROLE, administrator);
        _grantRole(ISSUER_ROLE, administrator);
    }

    function issueCertificate(string calldata certificateId, bytes32 documentHash)
        external onlyRole(ISSUER_ROLE)
    {
        require(bytes(certificateId).length > 0, "Certificate ID is required");
        require(documentHash != bytes32(0), "Document hash is required");
        require(!certificates[certificateId].exists, "Certificate already exists");

        certificates[certificateId] = Certificate(documentHash, block.timestamp, true, false);
        emit CertificateIssued(certificateId, documentHash, block.timestamp, msg.sender);
    }

    function revokeCertificate(string calldata certificateId) external onlyRole(ISSUER_ROLE) {
        require(certificates[certificateId].exists, "Certificate not found");
        require(!certificates[certificateId].revoked, "Certificate already revoked");
        certificates[certificateId].revoked = true;
        emit CertificateRevoked(certificateId, block.timestamp, msg.sender);
    }

    function getCertificate(string calldata certificateId)
        external view returns (bytes32 documentHash, uint256 issueDate, bool exists, bool revoked)
    {
        Certificate memory certificate = certificates[certificateId];
        return (certificate.documentHash, certificate.issueDate, certificate.exists, certificate.revoked);
    }

    function verifyCertificate(string calldata certificateId, bytes32 documentHash)
        external view returns (VerificationResult)
    {
        Certificate memory certificate = certificates[certificateId];
        if (!certificate.exists) return VerificationResult.NOT_FOUND;
        if (certificate.revoked) return VerificationResult.REVOKED;
        if (certificate.documentHash != documentHash) return VerificationResult.HASH_MISMATCH;
        return VerificationResult.VALID;
    }

    function transferAdministrator(address newAdministrator) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(newAdministrator != address(0), "Invalid administrator");
        _grantRole(DEFAULT_ADMIN_ROLE, newAdministrator);
        _grantRole(ISSUER_ROLE, newAdministrator);
        renounceRole(DEFAULT_ADMIN_ROLE, msg.sender);
        renounceRole(ISSUER_ROLE, msg.sender);
    }
}
