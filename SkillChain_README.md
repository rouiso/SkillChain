# SkillChain

**A decentralized platform for validating skills and training
credentials using Solidity and Ethereum.**

SkillChain enables authorized training providers and educational
institutions to issue digital badges that represent skills acquired by
learners. Each badge is registered on the Ethereum blockchain, allowing
students to share a verifiable credential and employers to check its
issuer and current validity.

> **Project type:** Blockchain mini-project\
> **Smart-contract language:** Solidity (`^0.8.24`)\
> **Blockchain:** Ethereum (Sepolia testnet for development)\
> **Wallet:** MetaMask\
> **Development environment:** Remix IDE\
> **Optional frontend:** HTML, CSS, JavaScript or React\
> **Optional libraries:** OpenZeppelin, ethers.js

------------------------------------------------------------------------

## Table of contents

-   [1. Project objectives](#1-project-objectives)
-   [2. Problem statement](#2-problem-statement)
-   [3. Main actors](#3-main-actors)
-   [4. Functional requirements](#4-functional-requirements)
-   [5. Smart-contract architecture](#5-smart-contract-architecture)
-   [6. Suggested data model](#6-suggested-data-model)
-   [7. Application architecture](#7-application-architecture)
-   [8. Main workflows](#8-main-workflows)
-   [9. Technology stack](#9-technology-stack)
-   [10. Project structure](#10-project-structure)
-   [11. Setup and deployment](#11-setup-and-deployment)
-   [12. Testing plan](#12-testing-plan)
-   [13. Security and privacy
    considerations](#13-security-and-privacy-considerations)
-   [14. Project scope and
    limitations](#14-project-scope-and-limitations)
-   [15. Future improvements](#15-future-improvements)
-   [16. Team](#16-team)

------------------------------------------------------------------------

## 1. Project objectives

The main objectives of SkillChain are to:

-   Allow an administrator to authorize and deactivate training
    providers.
-   Allow authorized providers to register skills and issue badges to
    learners.
-   Associate each badge with a learner's Ethereum address.
-   Allow learners and employers to inspect badge details.
-   Allow the issuing provider to revoke a badge when necessary.
-   Make badge issuance and revocation traceable through blockchain
    transactions and events.

## 2. Problem statement

Skills and training credentials are commonly presented as PDFs, paper
certificates, or statements on a CV. Employers may have difficulty
checking whether a credential is genuine or whether it has been
withdrawn.

SkillChain uses Ethereum smart contracts to record credential references
and their status. A verifier can query the blockchain without having to
contact the issuer for every verification.

The blockchain record proves that a credential was issued by a
particular authorized address and that its on-chain status has not been
revoked. It does not, by itself, prove that the training provider
assessed the learner correctly; that responsibility remains with the
issuer.

## 3. Main actors

  -----------------------------------------------------------------------
  Actor                               Responsibilities
  ----------------------------------- -----------------------------------
  Administrator                       Authorizes and deactivates training
                                      providers.

  Training provider                   Registers skills, issues badges,
                                      and revokes badges it issued.

  Learner                             Receives badges and shares their
                                      badge IDs or wallet address.

  Employer / verifier                 Reads badge information and checks
                                      its validity.
  -----------------------------------------------------------------------

## 4. Functional requirements

### Provider management

-   The administrator can authorize a provider address.
-   The administrator can deactivate a provider address.
-   The system can report whether an address is currently authorized.
-   Only the administrator can manage provider authorization.

### Skill management

-   An authorized provider can register a skill.
-   A skill has a unique identifier, name, and category.
-   The system can return the details of a registered skill.

### Badge issuance

-   An authorized provider can issue a badge to a learner's Ethereum
    address.
-   Each badge has a unique identifier.
-   A badge records its learner, issuer, skill, issue date, and
    revocation status.
-   The system emits an event when a badge is issued.

### Badge verification

-   A user can retrieve badge details by badge ID.
-   A user can check whether a badge exists and is currently valid.
-   Verification checks that the badge has not been revoked and that its
    issuer is an authorized provider, according to the project's chosen
    policy.

### Badge revocation

-   Only the provider that issued a badge can revoke it.
-   A badge cannot be revoked more than once.
-   The system emits an event when a badge is revoked.
-   Revocation does not erase the historical on-chain record.

## 5. Smart-contract architecture

The proposed design uses two Solidity contracts.

### `TrainingProvider.sol`

Responsible for provider authorization.

Suggested functions:

  ---------------------------------------------------------------------------------
  Function                          Purpose                 Access
  --------------------------------- ----------------------- -----------------------
  `registerProvider(address)`       Authorize a provider    Administrator

  `removeProvider(address)`         Deactivate a provider   Administrator

  `isAuthorizedProvider(address)`   Check provider status   Public view

  `owner()` / access-control getter Read administrator      Public view, depending
                                    information             on implementation
  ---------------------------------------------------------------------------------

Suggested events:

-   `ProviderRegistered(address indexed provider)`
-   `ProviderRemoved(address indexed provider)`

### `SkillBadge.sol`

Responsible for skills and badges.

Suggested functions:

  -------------------------------------------------------------------------------
  Function                        Purpose                 Access
  ------------------------------- ----------------------- -----------------------
  `addSkill(string,string)`       Register a skill and    Authorized provider
                                  category                

  `issueBadge(address,uint256)`   Issue a badge for a     Authorized provider
                                  registered skill        

  `revokeBadge(uint256)`          Revoke a badge issued   Issuing provider
                                  by the caller           

  `getBadgeDetails(uint256)`      Read badge information  Public view

  `verifyBadge(uint256)`          Check current badge     Public view
                                  validity                

  `getUserBadges(address)`        List badge IDs for a    Public view
                                  learner                 

  `getSkillDetails(uint256)`      Read skill information  Public view
  -------------------------------------------------------------------------------

Suggested events:

-   `SkillAdded(uint256 indexed skillId, address indexed issuer)`
-   `BadgeIssued(uint256 indexed badgeId, address indexed learner, address indexed issuer)`
-   `BadgeRevoked(uint256 indexed badgeId, address indexed issuer)`

**Contract interaction:** `SkillBadge` should query `TrainingProvider`
through a Solidity interface before allowing provider-only actions. The
deployed provider-contract address must be configured safely during
deployment.

### Important design choice: NFT or custom badge record?

For the first version, a custom Solidity `struct` and mappings are
sufficient to demonstrate issuance, verification, roles, and revocation.

ERC-1155 can be considered as an extension if the project specifically
needs token-standard compatibility. If badges are represented as tokens,
transferability should be disabled or carefully restricted so that a
learner cannot transfer a credential to another wallet. Revocation and
verification logic must still be implemented.

## 6. Suggested data model

The following structures are a starting point and can be adapted during
implementation.

``` solidity
struct Skill {
    uint256 id;
    address issuer;
    string name;
    string category;
    bool exists;
}

struct Badge {
    uint256 id;
    address learner;
    address issuer;
    uint256 skillId;
    uint256 issueDate;
    bool isRevoked;
    bool exists;
}
```

Possible mappings:

``` solidity
mapping(uint256 => Skill) public skills;
mapping(uint256 => Badge) public badges;
mapping(address => uint256[]) private learnerBadges;
```

Use monotonically increasing IDs or another collision-resistant ID
strategy. Validate non-zero addresses and ensure referenced skills exist
before issuing badges.

## 7. Application architecture

``` text
+---------------------------------------------------+
|                    Web Interface                  |
|       Provider Dashboard | Learner | Verifier     |
+---------------------------+-----------------------+
                            |
                            v
+---------------------------------------------------+
|                     MetaMask                      |
|          Wallet connection and transaction        |
|                     signing                       |
+---------------------------+-----------------------+
                            |
                            v
+---------------------------------------------------+
|                  Frontend (ethers.js)             |
|       Reads contract data and sends transactions  |
+---------------------------+-----------------------+
                            |
                            v
+---------------------------------------------------+
|                  Ethereum Sepolia                 |
|                                                   |
|   +----------------------+  +------------------+  |
|   |  TrainingProvider    |  |    SkillBadge    |  |
|   |  Provider access     |< | Skills and       |  |
|   |  management          |  | badge lifecycle  |  |
|   +----------------------+  +------------------+  |
+---------------------------------------------------+
```

The frontend communicates with the contracts using their deployed
addresses and ABI files. Read-only operations can use a public RPC
provider; transactions require a connected wallet and user approval.

## 8. Main workflows

### Workflow A: Authorize a training provider

1.  The administrator connects their wallet.
2.  The administrator enters the provider's Ethereum address.
3.  The frontend calls `registerProvider`.
4.  The administrator confirms the transaction in MetaMask.
5.  The contract records the provider and emits `ProviderRegistered`.

### Workflow B: Register a skill and issue a badge

1.  An authorized provider connects their wallet.
2.  The provider registers a skill, such as `Solidity Programming`, with
    a category.
3.  The provider selects a learner's wallet address.
4.  The provider selects the registered skill.
5.  The frontend calls `issueBadge`.
6.  The learner receives a badge ID that can be shared with a verifier.

### Workflow C: Verify a badge

1.  An employer opens the verification page.
2.  The employer enters a badge ID.
3.  The frontend calls `getBadgeDetails` and `verifyBadge`.
4.  The application displays the learner address, skill, issuer, issue
    date, and current status.
5.  The employer can inspect the transaction on a Sepolia block
    explorer.

### Workflow D: Revoke a badge

1.  The issuing provider connects their wallet.
2.  The provider selects a badge they issued.
3.  The frontend calls `revokeBadge`.
4.  The contract checks that the caller is the original issuer.
5.  The badge status changes to revoked and an event is emitted.
6.  Subsequent verification reports the badge as invalid.

## 9. Technology stack

  -----------------------------------------------------------------------
  Technology                          Usage
  ----------------------------------- -----------------------------------
  Solidity `^0.8.24`                  Smart-contract development

  Ethereum Sepolia                    Test blockchain

  Remix IDE                           Contract editing, compilation, and
                                      deployment

  MetaMask                            Wallet connection and transaction
                                      signing

  OpenZeppelin Contracts              Reusable access-control and
                                      security components

  JavaScript / React                  Optional web interface

  ethers.js                           Frontend-to-contract interaction

  Hardhat                             Optional automated compilation and
                                      testing

  Sepolia Etherscan                   Inspect deployed contracts and
                                      transactions
  -----------------------------------------------------------------------

Use test ETH only. Do not use real funds for the academic demonstration.

## 10. Project structure

A suggested repository structure:

``` text
skillchain/
├── contracts/
│   ├── TrainingProvider.sol
│   ├── SkillBadge.sol
│   └── interfaces/
│       └── ITrainingProvider.sol
├── scripts/
│   └── deploy.js
├── test/
│   ├── TrainingProvider.test.js
│   └── SkillBadge.test.js
├── frontend/
│   ├── src/
│   ├── public/
│   └── package.json
├── docs/
│   ├── requirements.md
│   └── diagrams/
├── .gitignore
├── hardhat.config.js
└── README.md
```

If Remix is used without Hardhat, the `scripts`, `test`, and
configuration files can be added later. Keep contract source files and
deployment details organized in the repository.

## 11. Setup and deployment

### Option A: Quick start with Remix

1.  Open [Remix IDE](https://remix.ethereum.org/).
2.  Create `TrainingProvider.sol`, `SkillBadge.sol`, and the provider
    interface.
3.  Implement the contracts using Solidity `^0.8.24`.
4.  Compile each contract with the matching compiler version.
5.  Connect MetaMask to the Sepolia test network.
6.  Obtain Sepolia test ETH from a trusted testnet faucet.
7.  In Remix, select **Injected Provider - MetaMask**.
8.  Deploy `TrainingProvider` first.
9.  Deploy `SkillBadge` with the deployed `TrainingProvider` address, if
    the constructor requires it.
10. Save the deployed addresses and ABI files for frontend integration.

### Option B: Local development with Hardhat

Prerequisites:

-   Node.js and npm
-   MetaMask
-   A Sepolia RPC endpoint
-   A test wallet funded with Sepolia ETH

Install dependencies:

``` bash
npm init -y
npm install --save-dev hardhat
npm install ethers @openzeppelin/contracts
```

Initialize Hardhat using the setup instructions for the installed
Hardhat version, then configure the Sepolia network and deploy scripts.

**Configuration safety:**

-   Store RPC URLs and private keys in environment variables.
-   Add `.env` to `.gitignore`.
-   Never commit a wallet private key or recovery phrase.
-   Use a dedicated test wallet, not a wallet holding real assets.

After deployment, record:

-   Network name and chain ID.
-   Contract addresses.
-   Compiler version.
-   Deployment transaction hashes.
-   Contract ABI files.

## 12. Testing plan

At minimum, test the following cases.

  Test                                                   Expected result
  ------------------------------------------------------ ----------------------------
  Administrator registers a provider                     Success
  Non-administrator registers a provider                 Revert
  Administrator deactivates a provider                   Success
  Deactivated provider attempts to issue a badge         Revert
  Authorized provider registers a skill                  Success
  Authorized provider issues a badge for a valid skill   Success
  Provider issues a badge for an unknown skill           Revert
  Verifier reads an existing badge                       Correct details returned
  Verifier checks a valid badge                          Valid
  Issuing provider revokes its badge                     Success
  Another provider tries to revoke that badge            Revert
  Verifier checks a revoked badge                        Invalid
  Learner badge list is queried                          Correct badge IDs returned

Also test zero addresses, duplicate or invalid inputs, unauthorized
calls, and boundary cases. Automated tests should verify both state
changes and emitted events.

## 13. Security and privacy considerations

-   Restrict administrative functions with role checks or OpenZeppelin
    access-control utilities.
-   Restrict badge issuance to authorized providers.
-   Restrict revocation to the original issuer, unless a clearly defined
    administrative recovery policy is added.
-   Validate addresses, IDs, and skill existence.
-   Emit events for important state changes.
-   Avoid storing personal information such as full names, email
    addresses, student numbers, or private documents directly on a
    public blockchain.
-   Prefer wallet addresses and non-sensitive identifiers. If off-chain
    documents are used, store them separately and record only a suitable
    cryptographic hash or reference on-chain.
-   Remember that blockchain data is public and generally immutable.
    Revocation changes the status; it does not erase the original
    transaction.
-   Review the contracts and test them thoroughly before deployment. A
    testnet deployment is not a security audit.

## 14. Project scope and limitations

### Included in the first version

-   Administrator-managed provider authorization.
-   Skill registration.
-   Badge issuance.
-   Badge lookup and verification.
-   Badge revocation.
-   Ethereum Sepolia deployment.
-   A basic interface for providers, learners, and verifiers, if time
    permits.

### Not required for the first version

-   Real-world identity verification.
-   Integration with university information systems.
-   Paid transactions or a marketplace.
-   Mobile application.
-   Production deployment on Ethereum mainnet.
-   Formal legal recognition of credentials.

The project demonstrates technical verification and traceability. It
does not independently certify the quality of a course or the
truthfulness of an issuer's assessment.

## 15. Future improvements

Possible extensions include:

-   ERC-1155 non-transferable badge tokens.
-   IPFS integration for public, non-sensitive credential metadata.
-   QR codes for quick badge verification.
-   Search and filtering by skill category.
-   A learner profile showing all earned badges.
-   Multiple administrator roles and provider governance.
-   Integration with university or learning-management systems.
-   A verification API for recruitment platforms.

## 16. Team

**Project:** SkillChain\
**Module:** Blockchain\
**Team:** \[Student 1\] and \[Student 2\]\
**Supervisor:** \[Professor's name\]\
**Academic year:** \[Academic year\]

------------------------------------------------------------------------

## References

-   [Solidity documentation](https://docs.soliditylang.org/)
-   [Ethereum developer
    documentation](https://ethereum.org/en/developers/docs/)
-   [Remix IDE](https://remix.ethereum.org/)
-   [OpenZeppelin Contracts
    documentation](https://docs.openzeppelin.com/contracts/)
-   [ethers.js documentation](https://docs.ethers.org/)
-   [Sepolia network
    information](https://ethereum.org/en/developers/docs/networks/)
