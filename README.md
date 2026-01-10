# 🏆 Cups Fun

**Provably Fair On-Chain Gambling Game on Movement Network**

A thrilling "Death Cup" survival game where players avoid the death tile across multiple rounds. Each round survived increases your multiplier - but hitting the death cup means losing your bet!

![Movement Network](https://img.shields.io/badge/Movement-Network-blue)
![Next.js](https://img.shields.io/badge/Next.js-16-black)
![Move](https://img.shields.io/badge/Smart%20Contracts-Move-purple)

---

## ✨ Features

- 🎲 **Survival Gameplay** - Pick cups, avoid death tiles, multiply your winnings
- 🔗 **On-Chain Verification** - All outcomes verified on Movement blockchain
- ✅ **Provably Fair** - Cryptographic proofs ensure no cheating possible
- 💰 **Real Money Betting** - Bet with USDC on Movement Network
- 📈 **Dynamic Multipliers** - Higher risk = higher rewards

---

## 🎮 How It Works

### The Game Flow

```mermaid
flowchart LR
    A["🎲 Fair Randomness<br/>Player + Server Seeds"] --> B["⛓️ On-Chain Commitment<br/>Merkle Root Stored"]
    B --> C["🎯 Play Rounds<br/>Pick Cups"]
    C --> D["✅ Cashout Verification<br/>Contract Validates"]
    D --> E["💰 Payout"]
```

### Three Pillars of Trust

| Step | Description |
|------|-------------|
| **🎲 Fair Randomness** | Death cups are derived from combined player + server seeds — neither party can manipulate outcomes |
| **⛓️ On-Chain Commitment** | A Merkle root of all death cups is stored on blockchain BEFORE you play, proving results weren't changed |
| **✅ Cashout Verification** | Smart contract validates Merkle proofs and recomputes death cups before paying out |

### Multiplier System

Each round you survive increases your multiplier:

| Cups | Death Chance | Multiplier |
|------|--------------|------------|
| 2    | 50%          | 2.00x      |
| 3    | 33%          | 1.50x      |
| 4    | 25%          | 1.33x      |
| 5    | 20%          | 1.25x      |
| 6    | 16.7%        | 1.20x      |
| 7    | 14.3%        | 1.17x      |

**Formula:** `Multiplier = n / (n - 1)` where n = number of cups

---

## 🏗️ Tech Stack

### Frontend
- **Next.js 16** - React framework with App Router
- **TypeScript** - Type-safe development
- **Tailwind CSS** - Styling
- **Privy** - Wallet authentication
- **Zustand** - State management

### Backend
- **Next.js API Routes** - Serverless functions
- **MongoDB** - Game sessions & user data
- **Viem** - Ethereum utilities for hashing

### Blockchain
- **Movement Network** - Aptos-compatible L2
- **Move Language** - Smart contracts
- **Fungible Assets** - USDC token standard

---

## 📁 Project Structure

```
cups_fun_website/
├── app/                    # Next.js App Router
│   ├── api/               # API Routes
│   │   └── game/          # Game endpoints
│   │       ├── start/     # Create new game
│   │       ├── confirm/   # Verify on-chain
│   │       ├── play-round/# Process moves
│   │       └── cashout/   # Generate proofs & payout
│   ├── docs/              # Documentation page
│   └── page.tsx           # Main game page
├── contracts/             # Move smart contracts
│   ├── sources/
│   │   ├── game.move      # Main game logic
│   │   └── token.move     # USDC token (FA)
│   └── tests/
│       └── game_tests.move
├── src/
│   ├── components/        # React components
│   │   ├── game/          # Game UI components
│   │   ├── landing/       # Landing page
│   │   └── web3/          # Wallet components
│   ├── hooks/             # Custom React hooks
│   │   ├── useGameState.ts
│   │   └── useRealMoneyGame.ts
│   ├── lib/
│   │   ├── crypto/        # Cryptographic utilities
│   │   │   ├── hash.ts    # Keccak256 hashing
│   │   │   └── merkle.ts  # Merkle tree implementation
│   │   ├── contract/      # Contract interaction
│   │   └── api/           # API utilities
│   └── config/            # Configuration
└── scripts/               # Utility scripts
```

---

## 📜 Smart Contracts

### Contract Address
```
0xd1faf1f4f9c953a29764b5ea432d1179638e55844e9724a036512fcd9bd01a79
```

### Modules

#### `game.move` - Main Game Logic

The core game module implementing provably fair gameplay:

```move
module cup_contract::game {
    // Constants
    const MAX_ROUNDS: u8 = 20;
    const MIN_TILES: u8 = 2;
    const MAX_TILES: u8 = 7;
    const HOUSE_EDGE_PERCENT: u64 = 10;  // 10% fee on wins
    const MAX_BET_PERCENT: u64 = 1;      // 1% of house pool
    const MAX_WIN_PERCENT: u64 = 5;      // 5% of house pool
}
```

**Key Functions:**

| Function | Description |
|----------|-------------|
| `create_game` | Create a new game with Merkle commitment |
| `cashout` | Verify proofs and pay out winnings |
| `faucet` | Get free tokens for testing |
| `deposit_to_house` | Admin: Add liquidity to house pool |
| `expire_game` | Admin: Mark expired games |

**View Functions:**

| Function | Description |
|----------|-------------|
| `get_game` | Get game details by ID |
| `get_max_bet` | Get current max bet (1% of pool) |
| `get_max_win` | Get current max win (5% of pool) |
| `get_house_pool` | Get house pool balance |

#### `token.move` - Fungible Asset Token

USDC token implementation using Aptos Fungible Asset standard:

```move
module cup_contract::cup_token {
    // Create a new fungible asset
    public fun create_fa(...): Object<Metadata>
    
    // Mint tokens (friend function for game module)
    public(friend) fun mint_to(...)
    
    // Transfer tokens
    public entry fun transfer(...)
}
```

### Contract Deployment

```bash
# Navigate to contracts directory
cd contracts

# Compile
aptos move compile

# Test
aptos move test

# Deploy
aptos move publish --named-addresses cup_contract=default
```

---

## 🔐 Provably Fair System

### How It Works

1. **Game Start:**
   - Server generates random `serverSeed` (32 bytes)
   - Player provides `playerSeed` from wallet
   - Death tiles computed: `hash(serverSeed + playerSeed + roundIndex) % nTiles`
   - Merkle tree built from all death tiles
   - Merkle root stored on-chain (immutable commitment)

2. **Gameplay:**
   - Player picks cups each round
   - Backend checks if choice matches death tile
   - Server seed remains secret during play

3. **Cashout:**
   - Server reveals `serverSeed` and Merkle proofs
   - Smart contract verifies:
     - Merkle proofs match stored commitment
     - Recomputed death tiles are correct
   - Payout transferred if valid

### Cryptographic Components

```typescript
// Death tile calculation (matches Move contract)
function computeDeathTile(serverSeed, playerSeed, roundIndex, nTiles) {
  const hash = keccak256(encodePacked(serverSeed, playerSeed, roundIndex));
  return hash.slice(0, 8) % nTiles;
}

// Merkle leaf hash
function createLeafHash(roundIndex, nTiles, deathTileIndex) {
  return keccak256(encodePacked(roundIndex, nTiles, deathTileIndex));
}
```

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- pnpm
- MongoDB
- Movement Network wallet

### Environment Variables

Create a `.env.local` file:

```env
# MongoDB
MONGODB_URI=mongodb://localhost:27017/cups_fun

# Privy (Authentication)
NEXT_PUBLIC_PRIVY_APP_ID=your_privy_app_id
PRIVY_APP_SECRET=your_privy_secret

# Movement Network
NEXT_PUBLIC_CONTRACT_ADDRESS=0xd1faf1f4f9c953a29764b5ea432d1179638e55844e9724a036512fcd9bd01a79
NEXT_PUBLIC_CHAIN_ID=177
NEXT_PUBLIC_RPC_URL=https://mevm.devnet.imola.movementlabs.xyz
```

### Installation

```bash
# Install dependencies
pnpm install

# Run development server
pnpm dev

# Build for production
pnpm build
```

### Run Tests

```bash
# Frontend tests
pnpm test

# Contract tests
cd contracts && aptos move test
```

---

## 📡 API Endpoints

### Game Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/game/start` | POST | Create a new game |
| `/api/game/confirm` | POST | Confirm on-chain creation |
| `/api/game/play-round` | POST | Submit a move |
| `/api/game/cashout` | POST | Request cashout |
| `/api/game/active` | GET | Get active game |
| `/api/game/[gameId]` | GET | Get game by ID |

### Example: Start Game

```typescript
POST /api/game/start
{
  "playerSeed": "0x...",
  "tilesArray": [3, 4, 5, 6],
  "betAmount": "1000000" // 1 USDC (6 decimals)
}

Response:
{
  "gameId": "0x...",
  "commitment": "0x...",
  "transactionData": {
    "to": "0x...",
    "data": "0x..."
  }
}
```

---

## 🎨 Documentation

Visit `/docs` for comprehensive documentation including:
- How to play
- Multiplier system
- Provably fair mechanism
- Security guarantees
- FAQ

---

## 🛡️ Security

### Guarantees

✅ **Server Can't Cheat:** Merkle root committed before player moves  
✅ **Player Can't Cheat:** Seeds committed at game start  
✅ **Verifiable by Anyone:** All inputs public after cashout  
✅ **Race Condition Prevented:** Game locked during cashout  

### Limits

- **Max Bet:** 1% of house pool
- **Max Win:** 5% of house pool
- **House Edge:** 10% on winnings only
- **Game Expiry:** 24 hours

---

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

---

## 🔗 Links

- **Website:** [cups.mom](https://cups.mom)
- **Documentation:** [cups.mom/docs](https://cups.mom/docs)
- **Movement Network:** [movementlabs.xyz](https://movementlabs.xyz)

---

Built with ❤️ on Movement Network
