/**
 * Contract Constants
 * Movement blockchain contract addresses and configuration
 */

import { CONTRACT_ADDRESS } from '@/src/lib/aptos';

// Movement contract module address
export const GAME_CONTRACT_MODULE = `${CONTRACT_ADDRESS}::game` as const;
export const TOKEN_CONTRACT_MODULE = `${CONTRACT_ADDRESS}::cup_token` as const;

// Token metadata address (FA Object address from initialize_usdc)
// This is the Object<Metadata> address returned by cup_token::create_fa
export const TOKEN_METADATA_ADDRESS = '0xd0b224826a331f13af413c297f727fd5696f23b6593a04a74a475406cd313b97' as const;

// Contract function names
export const GAME_FUNCTIONS = {
  FAUCET: 'faucet',
  CREATE_GAME: 'create_game',
  CASHOUT: 'cashout',
  GET_GAME: 'get_game',
  GET_HOUSE_POOL: 'get_house_pool',
  GET_MAX_BET: 'get_max_bet',
  GET_MAX_WIN: 'get_max_win',
} as const;

export const TOKEN_FUNCTIONS = {
  BALANCE_OF: 'balance_of',
  TRANSFER: 'transfer',
} as const;