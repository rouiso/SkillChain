# CertiChain

CertiChain is a diploma integrity prototype. The browser computes the PDF SHA-256, while the blockchain stores only the certificate identifier, hash, issue date, and status. PDFs and personal data remain off-chain.

## Requirements

- Node.js LTS and npm
- MetaMask (for issuing and revoking)
- Hardhat local node, then a Sepolia RPC URL for testnet deployment

## Install and run locally

```powershell
npm install
Copy-Item blockchain\.env.example blockchain\.env
npx hardhat node --config blockchain\hardhat.config.js
# in another terminal
npm run deploy --workspace blockchain -- --network localhost
npm run dev:backend --workspace backend
npm run dev:frontend --workspace frontend
```

Set `VITE_CONTRACT_ADDRESS` in `frontend/.env` to the deployed address. The local Hardhat deployer is the initial administrator and issuer.

## Test

```powershell
npm test
```

See each workspace README for Sepolia deployment and API details.
