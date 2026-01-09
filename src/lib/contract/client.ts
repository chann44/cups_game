import { Aptos, AptosConfig, Network } from "@aptos-labs/ts-sdk";
import { env } from "@/src/config/env";

export class MovementClient {
  private client: Aptos;
  private contractAddress: string;

  constructor() {
    const config = new AptosConfig({
      network: Network.CUSTOM,
      fullnode: env.rpcUrl,
    });
    this.client = new Aptos(config);
    this.contractAddress = env.contractAddress;
  }

  /**
   * Helper to convert hex string to byte array
   */
  private hexToBytes(hex: string): number[] {
    if (typeof hex !== 'string') return hex; // Already array?
    const normalized = hex.startsWith("0x") ? hex.slice(2) : hex;
    const bytes: number[] = [];
    for (let i = 0; i < normalized.length; i += 2) {
      bytes.push(parseInt(normalized.slice(i, i + 2), 16));
    }
    return bytes;
  }

  /**
   * Get game details from the contract
   * @param gameId The game ID (hex string)
   */
  async getGameFromContract(gameId: string) {
    try {
      // Convert gameId hex string to bytes array for Move contract
      const gameIdBytes = this.hexToBytes(gameId);
      
      const payload = {
        function: `${this.contractAddress}::game::get_game` as `${string}::${string}::${string}`,
        functionArguments: [gameIdBytes],
      };

      const result = await this.client.view({ payload });
      
      // result is an array of return values:
      // [player, bet_amount, commitment, player_seed, tiles_array, active, created_at]
      
      const [
        player,
        betAmount,
        commitment,
        playerSeed,
        tilesArray, // vector<u8> (hex string)
        active,
        createdAt
      ] = result;

      // Convert tilesArray hex string to number[]
      const tiles = this.hexToBytes(tilesArray as string);

      return {
        player: player as string,
        betAmount: betAmount as string,
        commitment: commitment as string,
        playerSeed: playerSeed as string,
        tilesArray: tiles, 
        active: active as boolean,
        createdAt: createdAt as string
      };
    } catch (error) {
      console.error("Error fetching game from contract:", error);
      throw error;
    }
  }

  /**
   * Get the current house pool balance by checking FA balance
   */
  async getHousePool(): Promise<string> {
    try {
      // FA address for the token
      const FA_ADDRESS = "0xd0b224826a331f13af413c297f727fd5696f23b6593a04a74a475406cd313b97";
      
      // Get the FA balance of the contract address
      const payload = {
        function: `0x1::primary_fungible_store::balance` as `${string}::${string}::${string}`,
        typeArguments: [`0x1::fungible_asset::Metadata`],
        functionArguments: [this.contractAddress, FA_ADDRESS],
      };

      const [balance] = await this.client.view({ payload });
      return balance as string;
    } catch (error) {
      console.error("Error fetching house pool:", error);
      // Return 0 if there's an error instead of throwing
      return "0";
    }
  }

  /**
   * Get the max bet amount allowed (1% of house pool)
   */
  async getMaxBet(): Promise<string> {
    try {
      const housePool = await this.getHousePool();
      const housePoolBigInt = BigInt(housePool);
      
      // Max bet is 1% of house pool
      const maxBet = housePoolBigInt / BigInt(100);
      
      return maxBet.toString();
    } catch (error) {
      console.error("Error calculating max bet:", error);
      return "0";
    }
  }

  /**
   * Get the max win amount allowed
   */
  async getMaxWin(): Promise<string> {
    try {
      const payload = {
        function: `${this.contractAddress}::game::get_max_win` as `${string}::${string}::${string}`,
        functionArguments: [],
      };

      const [maxWin] = await this.client.view({ payload });
      return maxWin as string;
    } catch (error) {
      console.error("Error fetching max win:", error);
      throw error;
    }
  }

  /**
   * Get all contract limits (pool, max bet, max win)
   */
  async getContractLimits() {
    try {
      // Execute in parallel for efficiency
      const [housePool, maxBet, maxWin] = await Promise.all([
        this.getHousePool(),
        this.getMaxBet(),
        this.getMaxWin()
      ]);

      return {
        housePool,
        maxBet,
        maxWin
      };
    } catch (error) {
      console.error("Error fetching contract limits:", error);
      throw error;
    }
  }
}

export const movementClient = new MovementClient();

/**
 * Verify game exists on-chain and matches expected data
 */
export async function verifyGameOnChain(
  gameId: `0x${string}`,
  expectedPlayer: `0x${string}`,
  expectedCommitment: `0x${string}`
): Promise<boolean> {
  try {
    const game = await movementClient.getGameFromContract(gameId);

    // Verify player matches
    if (game.player.toLowerCase() !== expectedPlayer.toLowerCase()) {
      console.error("Player mismatch", {
        expected: expectedPlayer,
        actual: game.player,
      });
      return false;
    }

    // Verify commitment matches
    if (game.commitment.toLowerCase() !== expectedCommitment.toLowerCase()) {
      console.error("Commitment mismatch", {
        expected: expectedCommitment,
        actual: game.commitment,
      });
      return false;
    }

    // Verify game is active
    if (!game.active) {
      console.error("Game is not active on-chain");
      return false;
    }

    return true;
  } catch (error) {
    console.error("Error verifying game on-chain:", error);
    return false;
  }
}

/**
 * Export standalone functions for direct usage
 */
export const getHousePool = () => movementClient.getHousePool();
export const getMaxBet = () => movementClient.getMaxBet();
export const getMaxWin = () => movementClient.getMaxWin();
export const getGameFromContract = (gameId: string) => movementClient.getGameFromContract(gameId);
export const getContractLimits = () => movementClient.getContractLimits();
