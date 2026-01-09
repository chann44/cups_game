/**
 * Merkle Tree Utilities
 * Using merkletreejs with keccak256 for provably fair verification
 */

import { MerkleTree } from "merkletreejs";
import { keccak256 as viemKeccak256 } from "viem";
import { createLeafHash, computeAllDeathTiles, generateServerSeed, hashServerSeed } from "./hash";

/**
 * Convert viem keccak256 output to Buffer for merkletreejs
 */
function keccak256Buffer(data: string | Buffer): Buffer {
  const hash = viemKeccak256(
    typeof data === "string" ? (data as `0x${string}`) : (`0x${data.toString("hex")}` as `0x${string}`)
  );
  return Buffer.from(hash.slice(2), "hex");
}

/**
 * Build Merkle tree from game configuration
 */
export function buildMerkleTree(
  serverSeed: `0x${string}`,
  playerSeed: `0x${string}`,
  tilesArray: number[]
): {
  tree: MerkleTree;
  root: `0x${string}`;
  leaves: `0x${string}`[];
} {
  // Compute death tiles for all rounds
  const deathTiles = computeAllDeathTiles(serverSeed, playerSeed, tilesArray);

  // Create leaf hashes
  const leaves = tilesArray.map((nTiles, roundIndex) => {
    const deathTileIndex = deathTiles[roundIndex];
    return createLeafHash(roundIndex, nTiles, deathTileIndex);
  });

  // Convert leaves to buffers
  const leafBuffers = leaves.map((leaf) => Buffer.from(leaf.slice(2), "hex"));

  // Build Merkle tree (sortPairs: true to match OpenZeppelin)
  const tree = new MerkleTree(leafBuffers, keccak256Buffer, {
    sortPairs: true,
  });

  // Get root as hex string
  const rootBuffer = tree.getRoot();
  const root = `0x${rootBuffer.toString("hex")}` as `0x${string}`;

  return { tree, root, leaves };
}

/**
 * Generate Merkle proof for a specific round
 */
export function getMerkleProof(
  tree: MerkleTree,
  roundIndex: number,
  leaves: `0x${string}`[]
): `0x${string}`[] {
  const leaf = leaves[roundIndex];
  const leafBuffer = Buffer.from(leaf.slice(2), "hex");
  const proof = tree.getHexProof(leafBuffer);
  return proof as `0x${string}`[];
}

/**
 * Generate all Merkle proofs for survived rounds (0 to roundReached)
 */
export function generateAllProofs(
  tree: MerkleTree,
  roundReached: number,
  leaves: `0x${string}`[]
): `0x${string}`[][] {
  const proofs: `0x${string}`[][] = [];

  for (let i = 0; i <= roundReached; i++) {
    const proof = getMerkleProof(tree, i, leaves);
    proofs.push(proof);
  }

  return proofs;
}

/**
 * Verify a Merkle proof
 */
export function verifyMerkleProof(
  proof: `0x${string}`[],
  leaf: `0x${string}`,
  root: `0x${string}`
): boolean {
  const leafBuffer = Buffer.from(leaf.slice(2), "hex");
  const rootBuffer = Buffer.from(root.slice(2), "hex");
  const proofBuffers = proof.map((p) => Buffer.from(p.slice(2), "hex"));

  return MerkleTree.verify(proofBuffers, leafBuffer, rootBuffer, keccak256Buffer, {
    sortPairs: true,
  });
}

/**
 * Complete game setup: Generate server seed, build Merkle tree
 */
export function setupGame(
  playerSeed: `0x${string}`,
  tilesArray: number[]
): {
  serverSeed: `0x${string}`;
  serverSeedHash: `0x${string}`;
  merkleRoot: `0x${string}`;
  tree: MerkleTree;
  leaves: `0x${string}`[];
  deathTiles: number[];
} {
  // Generate server seed
  const serverSeed = generateServerSeed();
  const serverSeedHash = hashServerSeed(serverSeed);

  // Build Merkle tree
  const { tree, root, leaves } = buildMerkleTree(
    serverSeed,
    playerSeed,
    tilesArray
  );

  // Compute death tiles
  const deathTiles = computeAllDeathTiles(serverSeed, playerSeed, tilesArray);

  return {
    serverSeed,
    serverSeedHash,
    merkleRoot: root,
    tree,
    leaves,
    deathTiles,
  };
}
