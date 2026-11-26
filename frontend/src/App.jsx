import { useCallback, useEffect, useState } from "react";
import { BrowserProvider, Contract } from "ethers";

const providerAbi = [
  "function owner() view returns (address)",
  "function isAuthorizedProvider(address) view returns (bool)",
  "function registerProvider(address)",
  "function removeProvider(address)"
];

const badgeAbi = [
  "function addSkill(string name,string description,string category) returns (uint256)",
  "function issueBadge(address student,uint256 skillId) returns (uint256)",
  "function revokeBadge(uint256 badgeId)",
  "function getSkillDetails(uint256 skillId) view returns (tuple(uint256 id,address issuer,string name,string description,string category,bool exists))",
  "function getBadgeDetails(uint256 badgeId) view returns (tuple(uint256 id,address student,address issuer,uint256 skillId,uint256 issueDate,bool isRevoked,bool exists))",
  "function verifyBadge(uint256 badgeId) view returns (bool)",
  "function getUserBadges(address student) view returns (uint256[])"
];

const providerAddress = import.meta.env.VITE_PROVIDER_CONTRACT_ADDRESS || "";
const badgeAddress = import.meta.env.VITE_BADGE_CONTRACT_ADDRESS || "";
const expectedChainId = BigInt(import.meta.env.VITE_CHAIN_ID || "11155111");

function shortAddress(address) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

function explainError(error) {
  return error?.shortMessage || error?.reason || error?.message || "The transaction failed.";
}

export default function App() {
  const [account, setAccount] = useState("");
  const [chainId, setChainId] = useState(null);
  const [providerContract, setProviderContract] = useState(null);
  const [badgeContract, setBadgeContract] = useState(null);
  const [owner, setOwner] = useState("");
  const [authorized, setAuthorized] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [providerInput, setProviderInput] = useState("");
  const [skill, setSkill] = useState({ name: "", description: "", category: "" });
  const [issueInput, setIssueInput] = useState({ student: "", skillId: "" });
  const [lookupId, setLookupId] = useState("");
  const [lookup, setLookup] = useState(null);
  const [learnerInput, setLearnerInput] = useState("");
  const [learnerBadges, setLearnerBadges] = useState([]);

  const configured = Boolean(providerAddress && badgeAddress);
  const isAdmin = Boolean(account && owner && account.toLowerCase() === owner.toLowerCase());
  const correctNetwork = chainId === expectedChainId;
  const refreshAccess = useCallback(async (address, providerContractInstance) => {
    if (!address || !providerContractInstance) return;
    const [contractOwner, isProvider] = await Promise.all([
      providerContractInstance.owner(),
      providerContractInstance.isAuthorizedProvider(address)
    ]);
    setOwner(contractOwner);
    setAuthorized(isProvider);
  }, []);

  const connectWallet = useCallback(async () => {
    if (!window.ethereum) {
      setMessage("Install MetaMask to connect a wallet.");
      return;
    }
    if (!configured) {
      setMessage("Add both deployed contract addresses to frontend/.env.local first.");
      return;
    }
    try {
      const browserProvider = new BrowserProvider(window.ethereum);
      const accounts = await browserProvider.send("eth_requestAccounts", []);
      const network = await browserProvider.getNetwork();
      const signer = await browserProvider.getSigner();
      const providers = new Contract(providerAddress, providerAbi, signer);
      const badges = new Contract(badgeAddress, badgeAbi, signer);
      setAccount(accounts[0]);
      setChainId(network.chainId);
      setProviderContract(providers);
      setBadgeContract(badges);
      await refreshAccess(accounts[0], providers);
      setMessage("");
    } catch (error) {
      setMessage(explainError(error));
    }
  }, [configured, refreshAccess]);

  useEffect(() => {
    if (!window.ethereum) return undefined;
    const onAccountsChanged = () => {
      setAccount("");
      setChainId(null);
      setProviderContract(null);
      setBadgeContract(null);
      setOwner("");
      setAuthorized(false);
      setLookup(null);
      setLearnerBadges([]);
    };
    const onChainChanged = () => window.location.reload();
    window.ethereum.on("accountsChanged", onAccountsChanged);
    window.ethereum.on("chainChanged", onChainChanged);
    return () => {
      window.ethereum.removeListener("accountsChanged", onAccountsChanged);
      window.ethereum.removeListener("chainChanged", onChainChanged);
    };
  }, []);

  async function transact(action, successMessage) {
    if (!correctNetwork) {
      setMessage(`Switch MetaMask to chain ID ${expectedChainId.toString()} before sending transactions.`);
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const resultMessage = await action();
      setMessage(resultMessage || successMessage);
      if (account && providerContract) await refreshAccess(account, providerContract);
    } catch (error) {
      setMessage(explainError(error));
    } finally {
      setBusy(false);
    }
  }

  async function manageProvider(register) {
    if (!providerInput.trim()) {
      setMessage("Enter a provider wallet address.");
      return;
    }
    await transact(async () => {
      const tx = register
        ? await providerContract.registerProvider(providerInput.trim())
        : await providerContract.removeProvider(providerInput.trim());
      await tx.wait();
      setProviderInput("");
    }, register ? "Training provider authorized." : "Training provider deactivated.");
  }

  async function addSkill(event) {
    event.preventDefault();
    await transact(async () => {
      const tx = await badgeContract.addSkill(skill.name.trim(), skill.description.trim(), skill.category.trim());
      const receipt = await tx.wait();
      const event = receipt.logs
        .map((log) => {
          try { return badgeContract.interface.parseLog(log); } catch { return null; }
        })
        .find((parsed) => parsed?.name === "SkillAdded");
      setSkill({ name: "", description: "", category: "" });
      return event ? `Skill registered with ID ${event.args.skillId.toString()}.` : undefined;
    }, "Skill registered.");
  }

  async function issueBadge(event) {
    event.preventDefault();
    await transact(async () => {
      const tx = await badgeContract.issueBadge(issueInput.student.trim(), issueInput.skillId.trim());
      const receipt = await tx.wait();
      const issued = receipt.logs
        .map((log) => {
          try { return badgeContract.interface.parseLog(log); } catch { return null; }
        })
        .find((parsed) => parsed?.name === "BadgeIssued");
      setIssueInput({ student: "", skillId: "" });
      return issued ? `Badge issued successfully. Share badge ID ${issued.args.badgeId.toString()}.` : undefined;
    }, "Badge issued.");
  }

  async function verifyBadge(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setLookup(null);
    try {
      if (!badgeContract || !lookupId.trim()) throw new Error("Connect a wallet and enter a badge ID.");
      const [details, valid, skillDetails] = await Promise.all([
        badgeContract.getBadgeDetails(lookupId.trim()),
        badgeContract.verifyBadge(lookupId.trim()),
        badgeContract.getBadgeDetails(lookupId.trim()).then((badge) => badgeContract.getSkillDetails(badge.skillId))
      ]);
      setLookup({ details, valid, skill: skillDetails });
    } catch (error) {
      setMessage(explainError(error));
    } finally {
      setBusy(false);
    }
  }

  async function loadLearnerBadges(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setLearnerBadges([]);
    try {
      if (!badgeContract || !learnerInput.trim()) throw new Error("Connect a wallet and enter a learner address.");
      const ids = await badgeContract.getUserBadges(learnerInput.trim());
      const results = await Promise.all(ids.map(async (id) => {
        const details = await badgeContract.getBadgeDetails(id);
        const skillDetails = await badgeContract.getSkillDetails(details.skillId);
        const valid = await badgeContract.verifyBadge(id);
        return { id, details, skill: skillDetails, valid };
      }));
      setLearnerBadges(results);
    } catch (error) {
      setMessage(explainError(error));
    } finally {
      setBusy(false);
    }
  }

  async function revokeBadge(id) {
    await transact(async () => {
      const tx = await badgeContract.revokeBadge(id);
      await tx.wait();
      if (lookup?.details.id === id) {
        setLookup((previous) => previous
          ? { ...previous, valid: false, details: { ...previous.details, isRevoked: true } }
          : previous);
      }
      setLearnerBadges((badges) => badges.map((badge) => (
        badge.id === id ? { ...badge, valid: false, details: { ...badge.details, isRevoked: true } } : badge
      )));
    }, `Badge ${id.toString()} revoked.`);
  }

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="SkillChain home"><span className="brand-mark">S</span> SkillChain</a>
        <div className="wallet-area">
          {account ? (
            <span className="wallet-chip"><span className={`dot ${correctNetwork ? "" : "warning"}`} />{shortAddress(account)}</span>
          ) : <span className="muted">Ethereum credentials, made verifiable.</span>}
          <button className="button button-dark" onClick={connectWallet}>{account ? "Connected" : "Connect wallet"}</button>
        </div>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">SKILLS YOU CAN VERIFY</p>
          <h1>Proof of skill.<br /><span>On the blockchain.</span></h1>
          <p className="hero-description">Issue trusted training credentials, keep their history transparent, and verify a badge in seconds.</p>
          <div className="hero-pills"><span>◈ Ethereum</span><span>◉ Non-transferable records</span><span>⌁ Public verification</span></div>
        </div>
        <div className="hero-card">
          <div className="card-glow" />
          <div className="badge-icon">✳</div>
          <div className="credential-label">SKILL CREDENTIAL</div>
          <h2>Solidity Programming</h2>
          <p>Blockchain · Verified on-chain</p>
          <div className="credential-footer"><span>ISSUED BY<br /><strong>Training provider</strong></span><span className="verified-mark">✓ VERIFIED</span></div>
        </div>
      </section>

      {!configured && <div className="notice">Contract addresses are not configured. Deploy the contracts and add them to <code>frontend/.env.local</code> to enable wallet features.</div>}
      {account && !correctNetwork && <div className="notice warning-box">Connected to chain {chainId?.toString()}. Switch to chain {expectedChainId.toString()} to use these contracts.</div>}
      {message && <div className="notice" role="status">{message}</div>}

      <section className="section-heading">
        <div><p className="eyebrow">YOUR WORKSPACE</p><h2>Manage credentials</h2></div>
        <p>Choose an action based on your role. Public verification and badge lookup are available to everyone with a connected wallet.</p>
      </section>

      <section className="dashboard-grid">
        {isAdmin && <article className="panel">
          <div className="panel-heading"><span className="panel-icon violet">♙</span><div><h3>Provider access</h3><p>Authorize or deactivate an issuer</p></div></div>
          <label htmlFor="provider-address">Provider wallet address</label>
          <input id="provider-address" value={providerInput} onChange={(event) => setProviderInput(event.target.value)} placeholder="0x…" />
          <div className="button-row">
            <button disabled={busy} className="button button-primary" onClick={() => manageProvider(true)}>Authorize provider</button>
            <button disabled={busy} className="button button-light" onClick={() => manageProvider(false)}>Deactivate</button>
          </div>
        </article>}

        {authorized && <article className="panel">
          <div className="panel-heading"><span className="panel-icon blue">✳</span><div><h3>Add a skill</h3><p>Register a credential your organization teaches</p></div></div>
          <form onSubmit={addSkill}>
            <label htmlFor="skill-name">Skill name</label>
            <input id="skill-name" required value={skill.name} onChange={(event) => setSkill({ ...skill, name: event.target.value })} placeholder="e.g. Solidity Programming" />
            <label htmlFor="skill-description">Description</label>
            <textarea id="skill-description" required value={skill.description} onChange={(event) => setSkill({ ...skill, description: event.target.value })} placeholder="What has the learner demonstrated?" rows="2" />
            <label htmlFor="skill-category">Category</label>
            <input id="skill-category" required value={skill.category} onChange={(event) => setSkill({ ...skill, category: event.target.value })} placeholder="e.g. Blockchain" />
            <button disabled={busy} className="button button-primary full-button">Register skill</button>
          </form>
        </article>}

        {authorized && <article className="panel">
          <div className="panel-heading"><span className="panel-icon green">↗</span><div><h3>Issue a badge</h3><p>Recognize a learner's verified achievement</p></div></div>
          <form onSubmit={issueBadge}>
            <label htmlFor="learner-wallet">Learner wallet address</label>
            <input id="learner-wallet" required value={issueInput.student} onChange={(event) => setIssueInput({ ...issueInput, student: event.target.value })} placeholder="0x…" />
            <label htmlFor="skill-id">Registered skill ID</label>
            <input id="skill-id" required min="1" type="number" value={issueInput.skillId} onChange={(event) => setIssueInput({ ...issueInput, skillId: event.target.value })} placeholder="e.g. 1" />
            <p className="field-note">A skill can only be issued by the provider that registered it.</p>
            <button disabled={busy} className="button button-primary full-button">Issue credential</button>
          </form>
        </article>}

        <article className="panel">
          <div className="panel-heading"><span className="panel-icon amber">⌕</span><div><h3>Verify a badge</h3><p>Check its issuer and current validity</p></div></div>
          <form onSubmit={verifyBadge}>
            <label htmlFor="badge-id">Badge ID</label>
            <div className="input-button"><input id="badge-id" required min="1" type="number" value={lookupId} onChange={(event) => setLookupId(event.target.value)} placeholder="Enter a badge ID" /><button disabled={busy} className="button button-dark">Verify</button></div>
          </form>
          {lookup && <CredentialCard badge={lookup.details} skill={lookup.skill} valid={lookup.valid} />}
        </article>

        <article className="panel">
          <div className="panel-heading"><span className="panel-icon blue">▤</span><div><h3>Learner badges</h3><p>View all credentials linked to a wallet</p></div></div>
          <form onSubmit={loadLearnerBadges}>
            <label htmlFor="learner-search">Learner wallet address</label>
            <div className="input-button"><input id="learner-search" required value={learnerInput} onChange={(event) => setLearnerInput(event.target.value)} placeholder="0x…" /><button disabled={busy} className="button button-dark">Search</button></div>
          </form>
          {learnerBadges.length > 0 && <div className="badge-list">{learnerBadges.map((item) => (
            <CredentialCard key={item.id.toString()} badge={item.details} skill={item.skill} valid={item.valid} onRevoke={authorized && item.details.issuer.toLowerCase() === account.toLowerCase() ? () => revokeBadge(item.id) : null} />
          ))}</div>}
          {learnerBadges.length === 0 && learnerInput && !busy && <p className="empty-state">No badges found for this address.</p>}
        </article>
      </section>

      {!account && <div className="connect-prompt"><span>◉</span><div><strong>Connect your wallet to get started</strong><p>MetaMask is used to authorize providers and sign on-chain actions.</p></div><button className="button button-primary" onClick={connectWallet}>Connect wallet</button></div>}

      <footer><span>SkillChain · Verifiable skills for a more trusted future</span><span>Testnet demo · Never use real funds</span></footer>
    </main>
  );
}

function CredentialCard({ badge, skill, valid, onRevoke }) {
  return (
    <div className="result-card">
      <div className="result-top"><span className={`status ${valid ? "valid" : "invalid"}`}>{valid ? "● Valid" : "● Invalid / revoked"}</span><span className="badge-number">Badge #{badge.id.toString()}</span></div>
      <h4>{skill.name}</h4>
      <p className="result-category">{skill.category}</p>
      <p className="result-description">{skill.description}</p>
      <dl><div><dt>Learner</dt><dd title={badge.student}>{shortAddress(badge.student)}</dd></div><div><dt>Issuer</dt><dd title={badge.issuer}>{shortAddress(badge.issuer)}</dd></div><div><dt>Issued</dt><dd>{new Date(Number(badge.issueDate) * 1000).toLocaleDateString()}</dd></div></dl>
      {onRevoke && !badge.isRevoked && <button className="revoke-button" onClick={onRevoke}>Revoke this badge</button>}
    </div>
  );
}
