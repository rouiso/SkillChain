# SkillChain

SkillChain is a decentralized platform for issuing and verifying skills and training credentials. Training organizations register skills and issue badges to learner Ethereum addresses. Anyone can inspect a badge's issuer and current validity; the issuing organization can revoke a badge without erasing its history.

This repository implements the requirements in `Cahier des charges.pdf`: provider authorization, skill registration, badge issuance, learner lookup, public verification, revocation, automated contract tests, Sepolia deployment support, and a MetaMask-enabled web interface.

> **Safety:** Use Sepolia test ETH and a dedicated test wallet only. Never enter a wallet private key or recovery phrase in the web interface or commit credentials.

## Presentation and technical discussion

The project includes a French presentation and oral-defense guide in [`PRESENTATION.md`](./PRESENTATION.md). It covers the application demonstration, architecture and implementation decisions, responsible use of generative AI, and example technical questions with answers. Use it to prepare the presentation and exchange; be ready to explain and defend the choices in your own words.

## Features

- **Administrator:** authorize and deactivate training providers.
- **Training provider:** register skills, issue learner badges, and revoke badges it issued.
- **Learner:** view all badge IDs associated with a wallet address.
- **Verifier:** inspect skill and issuer details and check that a badge is not revoked and its issuer remains authorized.
- **On-chain history:** Solidity events record provider, skill, and badge lifecycle actions.
- **Non-transferable credentials:** badges are records, not transferable tokens.

The verifier checks both revocation and the issuer's current authorization. Deactivating a provider therefore makes its badges invalid without deleting their history.

## Technology

- Solidity 0.8.24, Hardhat 2, OpenZeppelin Contracts 5
- React 18, Vite 5, ethers.js 6
- MetaMask and Ethereum Sepolia (chain ID `11155111`)

## Requirements

- Node.js 20 or newer and npm
- MetaMask browser extension
- A Sepolia RPC endpoint for deployment
- Sepolia test ETH in the deployment wallet

## Install

From the repository root:

```bash
npm install
cd frontend
npm install
cd ..
```

Compile the contracts and run the test suite:

```bash
npm run compile
npm test
```

Build the web interface:

```bash
npm run frontend:build
```

## Run locally

Start a local Hardhat node in one terminal:

```bash
npx hardhat node
```

Deploy to that node in a second terminal:

```bash
npx hardhat run scripts/deploy.js --network localhost
```

Copy the printed contract addresses into `frontend/.env.local`:

```dotenv
VITE_PROVIDER_CONTRACT_ADDRESS=0x...
VITE_BADGE_CONTRACT_ADDRESS=0x...
VITE_CHAIN_ID=31337
```

Add the Hardhat network to MetaMask (`http://127.0.0.1:8545`, chain ID `31337`) and import a **local development account** printed by Hardhat. Never use a real wallet's secret phrase or private key. In another terminal, launch the frontend:

```bash
npm run frontend:dev
```

Open the Vite URL (usually `http://localhost:5173`). The account that deploys `TrainingProvider` is the administrator. The admin can authorize another local account as a provider; after switching MetaMask accounts, that provider can add skills and issue badges.

## Deploy to Sepolia

1. Copy `.env.example` to `.env`.
2. Set `SEPOLIA_RPC_URL` and `SEPOLIA_PRIVATE_KEY` for a dedicated test wallet funded only with Sepolia test ETH. Keep `.env` private; it is ignored by git.
3. Deploy both contracts:

   ```bash
   npm run deploy:sepolia
   ```

4. Save the two printed contract addresses and configure `frontend/.env.local`:

   ```dotenv
   VITE_PROVIDER_CONTRACT_ADDRESS=0x...
   VITE_BADGE_CONTRACT_ADDRESS=0x...
   VITE_CHAIN_ID=11155111
   ```

5. In MetaMask, select Sepolia, then run `npm run frontend:dev` or build the frontend with `npm run frontend:build`.

The deployment script deploys `TrainingProvider` first and passes its address to `SkillBadge`. Do not deploy to Ethereum mainnet with this educational project.

## Contract interface

### `TrainingProvider.sol`

- `registerProvider(address)` and `removeProvider(address)`: administrator-only provider management.
- `isAuthorizedProvider(address)`: public authorization lookup.
- `owner()`: administrator lookup (provided by OpenZeppelin `Ownable`).

### `SkillBadge.sol`

- `addSkill(name, description, category)`: authorized provider registers a skill.
- `issueBadge(student, skillId)`: the provider that registered the skill issues a badge.
- `revokeBadge(badgeId)`: only the original issuer can revoke, and only once.
- `getSkillDetails(skillId)`, `getBadgeDetails(badgeId)`: public record lookups.
- `getUserBadges(student)`: public learner badge list.
- `verifyBadge(badgeId)`: returns whether the badge exists, is not revoked, and has an authorized issuer.

IDs start at 1 and increase monotonically. Personal information is not stored on-chain; only wallet addresses and skill/credential information are recorded.

## Project layout

```text
contracts/                 Solidity contracts
scripts/deploy.js           Sepolia/local deployment script
test/                       Hardhat contract tests
frontend/src/               React dApp
hardhat.config.js           Solidity and optional Sepolia configuration
.env.example                Deployment environment template
```

## Troubleshooting

- **Wallet features are unavailable:** set both contract addresses in `frontend/.env.local`, restart Vite, and connect MetaMask.
- **Wrong network warning:** switch MetaMask to the network matching `VITE_CHAIN_ID`. The default is Sepolia; use `31337` for the local Hardhat node.
- **Transaction reverts:** confirm the connected account has the needed role, the skill ID exists and belongs to that provider, and the learner address is valid.
- **Local chain was restarted:** local deployments and records are ephemeral; deploy both contracts again and update the local addresses if they changed.

## Scope and limitations

This is an educational prototype, not a production credential system or a security audit. It does not independently establish a learner's identity or the quality of an issuer's assessment. Blockchain data is public and immutable; revocation changes validity but does not erase the original record.

