import bs58 from "bs58";
import nacl from "tweetnacl";

export function vouchMessage(
  assetAddress: string,
  storySha256: string,
  makerId: string,
): string {
  return `tibeb:v1|${assetAddress}|${storySha256}|${makerId}`;
}

export function signVouch(message: string, secretKey: Uint8Array) {
  const signature = nacl.sign.detached(
    new TextEncoder().encode(message),
    secretKey,
  );
  return {
    message,
    signer: bs58.encode(nacl.sign.keyPair.fromSecretKey(secretKey).publicKey),
    signature: bs58.encode(signature),
  };
}

export function verifyVouch(
  vouch: ReturnType<typeof signVouch> | undefined,
  expectedMessage: string,
  expectedSigner: string,
): boolean {
  if (
    !vouch ||
    vouch.message !== expectedMessage ||
    vouch.signer !== expectedSigner
  )
    return false;
  if (vouch.signature.length > 88 || expectedSigner.length > 44) return false;
  const signature = bs58.decodeUnsafe(vouch.signature);
  const publicKey = bs58.decodeUnsafe(expectedSigner);
  if (
    signature?.length !== nacl.sign.signatureLength ||
    publicKey?.length !== nacl.sign.publicKeyLength
  )
    return false;
  return nacl.sign.detached.verify(
    new TextEncoder().encode(expectedMessage),
    signature,
    publicKey,
  );
}
