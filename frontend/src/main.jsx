import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { ethers } from "ethers";
import { QRCodeSVG } from "qrcode.react";
import "./style.css";

const ABI = [
  "function issueCertificate(string certificateId, bytes32 documentHash)",
  "function verifyCertificate(string certificateId, bytes32 documentHash) view returns (uint8)",
  "function revokeCertificate(string certificateId)",
  "event CertificateIssued(string certificateId, bytes32 documentHash, uint256 issueDate, address issuer)"
];
const api = import.meta.env.VITE_API_URL || "http://localhost:3001";
const contractAddress = import.meta.env.VITE_CONTRACT_ADDRESS;
async function sha256(file) { return ethers.hexlify(new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer()))); }

function App() {
  const [tab, setTab] = useState("verify");
  const [id, setId] = useState(new URLSearchParams(location.search).get("id") || "");
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [token, setToken] = useState("");
  const [login, setLogin] = useState({ email: "admin@certichain.local", password: "change-me" });
  const [message, setMessage] = useState("");
  const verify = async () => {
    if (!id || !file || !contractAddress) return setMessage("Enter an ID, PDF, and configure the contract address.");
    const provider = new ethers.JsonRpcProvider(import.meta.env.VITE_RPC_URL || "http://127.0.0.1:8545");
    const contract = new ethers.Contract(contractAddress, ABI, provider);
    const value = Number(await contract.verifyCertificate(id, await sha256(file)));
    setResult(["introuvable", "valide", "fichier différent", "révoqué"][value]);
  };
  const loginAdmin = async (e) => { e.preventDefault(); const r = await fetch(`${api}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(login) }); const data = await r.json(); if (!r.ok) return setMessage(data.error); setToken(data.token); setMessage("Connecté."); };
  const issue = async (e) => {
    e.preventDefault(); if (!file || !id || !token) return setMessage("Connectez-vous puis renseignez l'ID et le PDF.");
    const upload = new FormData(); upload.append("certificateId", id); upload.append("pdf", file);
    const r = await fetch(`${api}/api/admin/certificates`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: upload }); const data = await r.json(); if (!r.ok) return setMessage(data.error);
    if (!window.ethereum) return setMessage(`Hash calculé: ${data.documentHash}. Installez MetaMask pour signer.`);
    const signer = await new ethers.BrowserProvider(window.ethereum).getSigner(); const tx = await new ethers.Contract(contractAddress, ABI, signer).issueCertificate(id, `0x${data.documentHash}`); await tx.wait();
    await fetch(`${api}/api/admin/certificates/${id}/transaction`, { method: "PATCH", headers: { Authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ txHash: tx.hash }) });
    setMessage(`Certificat émis. Transaction: ${tx.hash}`); setResult(null);
  };
  return <main><header><h1>CertiChain</h1><p>Vérification décentralisée des diplômes</p><nav><button onClick={() => setTab("verify")}>Vérifier</button><button onClick={() => setTab("admin")}>Administration</button></nav></header>
    {tab === "verify" ? <section><h2>Vérifier un certificat</h2><p>Le PDF est haché localement et n'est jamais envoyé au serveur.</p><input placeholder="Identifiant du certificat" value={id} onChange={e => setId(e.target.value)} /><input type="file" accept="application/pdf" onChange={e => setFile(e.target.files[0])} /><button className="primary" onClick={verify}>Vérifier</button>{result && <div className={`result ${result === "valide" ? "ok" : "bad"}`}>{result}</div>}{id && <QRCodeSVG value={`${location.origin}/?id=${encodeURIComponent(id)}`} />}</section> :
      <section><h2>Émission</h2>{!token && <form onSubmit={loginAdmin}><input type="email" value={login.email} onChange={e => setLogin({ ...login, email: e.target.value })} /><input type="password" value={login.password} onChange={e => setLogin({ ...login, password: e.target.value })} /><button className="primary">Se connecter</button></form>}{token && <form onSubmit={issue}><input placeholder="Identifiant du certificat" value={id} onChange={e => setId(e.target.value)} /><input type="file" accept="application/pdf" onChange={e => setFile(e.target.files[0])} /><button className="primary">Émettre avec MetaMask</button></form>}</section>}
    {message && <p className="message">{message}</p>}</main>;
}
createRoot(document.getElementById("root")).render(<App />);
