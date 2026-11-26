require("@nomicfoundation/hardhat-ethers");
require("@nomicfoundation/hardhat-chai-matchers");
require("dotenv").config();

const sepoliaUrl = process.env.SEPOLIA_RPC_URL;
const sepoliaKey = process.env.SEPOLIA_PRIVATE_KEY;

module.exports = {
  solidity: "0.8.24",
  networks: {
    localhost: {
      url: "http://127.0.0.1:8545",
      chainId: 31337
    },
    ...(sepoliaUrl && sepoliaKey
      ? {
          sepolia: {
            url: sepoliaUrl,
            accounts: [sepoliaKey],
            chainId: 11155111
          }
        }
      : {})
  }
};
