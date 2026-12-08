/*
 * The stable cloud setup line (automatic-updates, "The cloud setup line is pasted once and never changes again").
 *
 * Unlike the older line, it holds no checksum. It names two things that rarely change: your relay's address and
 * the public half of your signing key. When a cloud environment sets up, the line asks the relay for the current
 * signed note, checks the signature with the key written in the line, then fetches the file the note names, checks
 * its checksum, and installs it. So a new reporter never needs a new line, and a relay that cannot sign cannot make
 * a cloud thread run anything new.
 *
 * Any failure installs nothing, prints one plain reason, and still exits 0: setup must never block a thread. The
 * script is small and plain on purpose. It cannot import the verification module (nothing is installed yet), so
 * its checks are tested against the same cases by running the real line against a fake relay.
 */

const RELAY_ADDRESS = /^https:\/\/[A-Za-z0-9.:-]+$/;
const LOOPBACK_ADDRESS = /^http:\/\/(?:127\.0\.0\.1|localhost):\d{1,5}$/;
const PUBLIC_KEY = /^[A-Za-z0-9+/]{40,100}={0,2}$/;

export interface StableLineOptions {
  /** Lets tests aim the line at a fake relay on this computer. Never set by the office itself. */
  readonly allowLoopback?: boolean;
}

/** The whole check, as plain JavaScript with no single quote in it (it sits inside a shell single-quoted word). */
function script(address: string, publicKey: string): string {
  return [
    `(async()=>{`,
    `const A="${address}",K="${publicKey}";`,
    `const c=require("crypto"),fs=require("fs"),cp=require("child_process"),F=require("os").tmpdir()+"/parks-reporter.mjs";`,
    `const say=m=>console.log("Parks & Recs: reporter not installed, "+m+".");`,
    `try{`,
    `const r=await fetch(A+"/reporter/current",{signal:AbortSignal.timeout(20000)});`,
    `if(!r.ok)return say("the relay has no current reporter");`,
    `const n=await r.json();`,
    `if(typeof n.manifest!=="string"||typeof n.signature!=="string"||!n.signature)return say("the signed note is incomplete");`,
    `let ok=false;`,
    `try{ok=c.verify(null,Buffer.from(n.manifest),c.createPublicKey({key:Buffer.from(K,"base64"),format:"der",type:"spki"}),Buffer.from(n.signature,"base64"))}catch{}`,
    `if(!ok)return say("the signed note does not match your key");`,
    `const m=JSON.parse(n.manifest);`,
    `if(m.v!==1||!Number.isInteger(m.n)||m.n<0||!/^[0-9a-f]{64}$/.test(m.sha256))return say("the signed note is not in a form this setup understands");`,
    `const b=await fetch(A+"/reporter/"+m.sha256,{signal:AbortSignal.timeout(20000)});`,
    `if(!b.ok)return say("the reporter file is not on the relay");`,
    `const f=Buffer.from(await b.arrayBuffer());`,
    `if(f.length>1500000||c.createHash("sha256").update(f).digest("hex")!==m.sha256)return say("the file does not match the checksum in the signed note");`,
    `fs.writeFileSync(F,f);`,
    `cp.execFileSync("node",[F,"install"],{stdio:"inherit",env:{...process.env,PARKS_TRUST_KEY:K,PARKS_TRUST_RELAY:A,PARKS_TRUST_BUILD:String(m.n)}});`,
    `}catch{say("the relay could not be reached")}`,
    `})()`,
  ].join("");
}

/** The line to paste, once. Throws when the address or key is not plain (the line goes into a shell). */
export function stableSetupLine(
  relayAddress: string,
  publicKey: string,
  options: StableLineOptions = {},
): string {
  const address = relayAddress.replace(/\/$/, "");
  const plain =
    RELAY_ADDRESS.test(address) || (options.allowLoopback === true && LOOPBACK_ADDRESS.test(address));
  if (!plain) throw new Error("The relay address must be a plain https address.");
  if (!PUBLIC_KEY.test(publicKey)) throw new Error("The public key must be base64 text.");
  return `node -e '${script(address, publicKey)}' || true`;
}
