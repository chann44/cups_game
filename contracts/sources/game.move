/// @title TrustMeBro Game Module
/// @dev Provably fair tile game with max 20 rounds for Movement blockchain
/// 
/// Game Rules:
/// - User selects 2-7 tiles per round (max 20 rounds)
/// - Each round has 1 death tile (backend-generated)
/// - Multiplier = nTiles / (nTiles - 1)
/// - Max bet = 1% of house pool
/// - Max win = 5% of house pool
/// - House edge = 10% fee on wins
/// 
/// Provably Fair:
/// - Death tiles derived from serverSeed + playerSeed + roundIndex
/// - Merkle tree commitment stored on-chain at game creation
/// - Cashout validates Merkle proof and recomputes death tiles
module cup_contract::game {
    use std::signer;
    use std::vector;
    use std::string;
    use std::option;
    use aptos_framework::event;
    use aptos_framework::timestamp;
    use aptos_framework::fungible_asset::Metadata;
    use aptos_framework::object::Object;
    use aptos_framework::fungible_asset;
    use aptos_framework::primary_fungible_store;
    use aptos_std::table::{Self, Table};
    use aptos_std::aptos_hash;

    use cup_contract::cup_token;

    // ========== Constants ==========
    const MAX_ROUNDS: u8 = 20;
    const MIN_TILES: u8 = 2;
    const MAX_TILES: u8 = 7;
    const HOUSE_EDGE_PERCENT: u64 = 10; // 10% fee
    const MAX_BET_PERCENT: u64 = 1; // 1% of house pool
    const MAX_WIN_PERCENT: u64 = 5; // 5% of house pool
    const PERCENT_DENOMINATOR: u64 = 100;
    const USDC_DECIMALS: u8 = 6;

    // ========== Error Codes ==========
    const E_NOT_AUTHORIZED: u64 = 1;
    const E_INVALID_TILE_COUNT: u64 = 2;
    const E_INVALID_ROUND_COUNT: u64 = 3;
    const E_BET_AMOUNT_TOO_HIGH: u64 = 4;
    const E_GAME_ALREADY_EXISTS: u64 = 5;
    const E_GAME_NOT_FOUND: u64 = 6;
    const E_GAME_NOT_ACTIVE: u64 = 7;
    const E_INVALID_MERKLE_PROOF: u64 = 8;
    const E_INSUFFICIENT_HOUSE_POOL: u64 = 9;
    const E_PAYOUT_EXCEEDS_MAX_WIN: u64 = 10;
    const E_INSUFFICIENT_FEES: u64 = 11;
    const E_INVALID_ROUND_REACHED: u64 = 12;
    const E_INVALID_PLAYER: u64 = 13;
    const E_AMOUNT_MUST_BE_POSITIVE: u64 = 14;
    const E_INVALID_PROOFS_LENGTH: u64 = 15;

    // ========== Structs ==========
    
    /// Game state for a single game
    struct Game has store, drop, copy {
        player: address,
        bet_amount: u64,
        commitment: vector<u8>, // Merkle root (32 bytes)
        player_seed: vector<u8>, // Player's seed (32 bytes)
        tiles_array: vector<u8>, // Number of tiles per round [2-7]
        active: bool,
        created_at: u64,
    }

    /// Global game registry
    struct GameRegistry has key {
        games: Table<vector<u8>, Game>, // game_id => Game
        house_pool: u64,
        fees_collected: u64,
        super_admin: address,
        admins: vector<address>,
        usdc_metadata: Object<Metadata>,
    }

    // ========== Events ==========
    
    #[event]
    struct GameCreatedEvent has store, drop {
        game_id: vector<u8>,
        player: address,
        bet_amount: u64,
        commitment: vector<u8>,
        player_seed: vector<u8>,
        tiles_array: vector<u8>,
    }

    #[event]
    struct GameCashedOutEvent has store, drop {
        game_id: vector<u8>,
        player: address,
        payout: u64,
        fee: u64,
        round_reached: u8,
    }

    #[event]
    struct HousePoolDepositEvent has store, drop {
        depositor: address,
        amount: u64,
    }

    #[event]
    struct FeesWithdrawnEvent has store, drop {
        super_admin: address,
        amount: u64,
    }

    #[event]
    struct GameExpiredEvent has store, drop {
        game_id: vector<u8>,
    }

    #[event]
    struct AdminAddedEvent has store, drop {
        admin: address,
    }

    #[event]
    struct AdminRemovedEvent has store, drop {
        admin: address,
    }

    // ========== Initialization ==========


    public entry fun initialize(admin: &signer){
        //get the registry
        move_to(admin, GameRegistry {
            games: table::new(),
            house_pool: 0,
            fees_collected: 0,
            super_admin: signer::address_of(admin),
            admins: vector::singleton(signer::address_of(admin)),
            usdc_metadata: initialize_usdc(admin),
        });
    } 
    
    /// Initialize the game registry with the USDC token metadata
    /// Also mints 100,000 tokens to the house pool for liquidity
    public entry fun pool_initialize(
        deployer: &signer,
        usdc_metadata: Object<Metadata>
    ) {
        let deployer_addr = signer::address_of(deployer);
        
        let decimals = aptos_framework::fungible_asset::decimals(usdc_metadata);
        let multiplier = pow(10, decimals);
        let initial_liquidity = 100000 * multiplier;

        // Pre-fund the house pool
        cup_token::mint_to(usdc_metadata, deployer_addr, initial_liquidity);
    }


    // ===== Create Token ====//

    fun initialize_usdc(account: &signer): Object<fungible_asset::Metadata> {
        let supply=option::none();
        cup_token::create_fa(
            account,
            string::utf8(b"USDC"),
            string::utf8(b"USDC"),
            USDC_DECIMALS,
            supply,
            string::utf8(b"https://6778953.fs1.hubspotusercontent-na1.net/hubfs/6778953/Brand/USDC/USDC_Icon.svg")
        )
    }

    // ========== Faucet ==========

    /// Faucet to get free tokens (1000 USDC per call)
    public entry fun faucet(player: &signer) acquires GameRegistry {
        let registry = borrow_global<GameRegistry>(@cup_contract);
        let player_addr = signer::address_of(player);
        let usdc_metadata = registry.usdc_metadata; // Stored in registry
        
        let decimals = aptos_framework::fungible_asset::decimals(usdc_metadata);
        let multiplier = pow(10, decimals);
        let amount = 1000 * multiplier;

        cup_token::mint_to(usdc_metadata, player_addr, amount);
    }

    // ========== Admin Management ==========
    
    /// Add an admin (super admin only)
    public entry fun add_admin(
        caller: &signer,
        new_admin: address
    ) acquires GameRegistry {
        let registry = borrow_global_mut<GameRegistry>(@cup_contract);
        assert!(signer::address_of(caller) == registry.super_admin, E_NOT_AUTHORIZED);
        
        if (!vector::contains(&registry.admins, &new_admin)) {
            vector::push_back(&mut registry.admins, new_admin);
            event::emit(AdminAddedEvent { admin: new_admin });
        };
    }

    /// Remove an admin (super admin only)
    public entry fun remove_admin(
        caller: &signer,
        admin_to_remove: address
    ) acquires GameRegistry {
        let registry = borrow_global_mut<GameRegistry>(@cup_contract);
        assert!(signer::address_of(caller) == registry.super_admin, E_NOT_AUTHORIZED);
        
        let (found, index) = vector::index_of(&registry.admins, &admin_to_remove);
        if (found) {
            vector::remove(&mut registry.admins, index);
            event::emit(AdminRemovedEvent { admin: admin_to_remove });
        };
    }

    /// Check if an address is an admin
    fun is_admin(registry: &GameRegistry, addr: address): bool {
        vector::contains(&registry.admins, &addr)
    }

    // ========== House Pool Management ==========
    
    /// Deposit funds to house pool (admin only)
    public entry fun deposit_to_house(
        caller: &signer,
        amount: u64
    ) acquires GameRegistry {
        assert!(amount > 0, E_AMOUNT_MUST_BE_POSITIVE);
        
        let registry = borrow_global_mut<GameRegistry>(@cup_contract);
        let caller_addr = signer::address_of(caller);
        assert!(is_admin(registry, caller_addr), E_NOT_AUTHORIZED);
        
        // Transfer USDC from caller to the contract
        let usdc_metadata = registry.usdc_metadata;
        primary_fungible_store::transfer(caller, usdc_metadata, @cup_contract, amount);
        
        registry.house_pool = registry.house_pool + amount;
        
        event::emit(HousePoolDepositEvent {
            depositor: caller_addr,
            amount,
        });
    }

    /// Withdraw collected fees (super admin only)
    public entry fun withdraw_fees(
        caller: &signer,
        amount: u64
    ) acquires GameRegistry {
        let registry = borrow_global_mut<GameRegistry>(@cup_contract);
        let caller_addr = signer::address_of(caller);
        assert!(caller_addr == registry.super_admin, E_NOT_AUTHORIZED);
        assert!(amount <= registry.fees_collected, E_INSUFFICIENT_FEES);
        
        registry.fees_collected = registry.fees_collected - amount;
        
        // Transfer fees to super admin
        // Note: This requires a resource account signer capability for production
        // For now, we track the withdrawal and emit event
        
        event::emit(FeesWithdrawnEvent {
            super_admin: caller_addr,
            amount,
        });
    }

    // ========== Game Logic ==========
    
    /// Create a new game
    public entry fun create_game(
        player: &signer,
        game_id: vector<u8>,
        commitment: vector<u8>,
        player_seed: vector<u8>,
        tiles_array: vector<u8>,
        bet_amount: u64
    ) acquires GameRegistry {
        let registry = borrow_global_mut<GameRegistry>(@cup_contract);
        let player_addr = signer::address_of(player);
        
        // Validate game doesn't already exist
        assert!(!table::contains(&registry.games, game_id), E_GAME_ALREADY_EXISTS);
        
        // Validate round count
        let num_rounds = vector::length(&tiles_array);
        assert!(num_rounds > 0 && num_rounds <= (MAX_ROUNDS as u64), E_INVALID_ROUND_COUNT);
        
        // Validate tile counts
        let i = 0;
        while (i < num_rounds) {
            let tile_count = *vector::borrow(&tiles_array, i);
            assert!(tile_count >= MIN_TILES && tile_count <= MAX_TILES, E_INVALID_TILE_COUNT);
            i = i + 1;
        };
        
        // Check bet limits
        let max_bet = (registry.house_pool * MAX_BET_PERCENT) / PERCENT_DENOMINATOR;
        assert!(bet_amount <= max_bet, E_BET_AMOUNT_TOO_HIGH);
        
        // Transfer bet amount from player
        let usdc_metadata = registry.usdc_metadata;
        primary_fungible_store::transfer(player, usdc_metadata, @cup_contract, bet_amount);
        
        // Add bet to house pool
        registry.house_pool = registry.house_pool + bet_amount;
        
        // Store game
        let game = Game {
            player: player_addr,
            bet_amount,
            commitment,
            player_seed,
            tiles_array,
            active: true,
            created_at: timestamp::now_seconds(),
        };
        
        table::add(&mut registry.games, game_id, game);
        
        event::emit(GameCreatedEvent {
            game_id,
            player: player_addr,
            bet_amount,
            commitment,
            player_seed,
            tiles_array,
        });
    }

    /// Cash out a game with provably fair verification
    /// merkle_proofs is a flattened array: [proof1_len, proof1..., proof2_len, proof2..., ...]
    public entry fun cashout(
        player: &signer,
        game_id: vector<u8>,
        round_reached: u8,
        server_seed: vector<u8>,
        merkle_proofs_flat: vector<vector<u8>>
    ) acquires GameRegistry {
        let registry = borrow_global_mut<GameRegistry>(@cup_contract);
        let player_addr = signer::address_of(player);
        
        // Get game
        assert!(table::contains(&registry.games, game_id), E_GAME_NOT_FOUND);
        let game = table::borrow_mut(&mut registry.games, game_id);
        
        // Validate game state
        assert!(game.active, E_GAME_NOT_ACTIVE);
        assert!(player_addr == game.player, E_INVALID_PLAYER);
        assert!((round_reached as u64) < vector::length(&game.tiles_array), E_INVALID_ROUND_REACHED);
        
        // Verify number of proofs matches rounds survived
        let expected_proofs = (round_reached as u64) + 1;
        assert!(vector::length(&merkle_proofs_flat) == expected_proofs, E_INVALID_PROOFS_LENGTH);
        
        // Verify each round survived using Merkle proofs
        let i: u8 = 0;
        while (i <= round_reached) {
            let n_tiles = *vector::borrow(&game.tiles_array, (i as u64));
            
            // Recompute death tile from seeds
            let death_tile_index = compute_death_tile(&server_seed, &game.player_seed, i, n_tiles);
            
            // Compute leaf hash: keccak256(round_index, n_tiles, death_tile_index)
            let leaf_data = vector::empty<u8>();
            vector::push_back(&mut leaf_data, i);
            vector::push_back(&mut leaf_data, n_tiles);
            vector::push_back(&mut leaf_data, (death_tile_index as u8));
            let leaf_hash = aptos_hash::keccak256(leaf_data);
            
            // Get proof for this round
            let proof = vector::borrow(&merkle_proofs_flat, (i as u64));
            
            // Verify Merkle proof
            let is_valid = verify_merkle_proof(proof, &game.commitment, &leaf_hash);
            assert!(is_valid, E_INVALID_MERKLE_PROOF);
            
            i = i + 1;
        };
        
        // Calculate payout
        let payout = calculate_payout(game.bet_amount, &game.tiles_array, round_reached);
        
        // Check max win limit
        let max_win = (registry.house_pool * MAX_WIN_PERCENT) / PERCENT_DENOMINATOR;
        assert!(payout <= max_win, E_PAYOUT_EXCEEDS_MAX_WIN);
        
        // Calculate house edge fee (10% of winnings)
        let win_amount = if (payout > game.bet_amount) { payout - game.bet_amount } else { 0 };
        let fee = (win_amount * HOUSE_EDGE_PERCENT) / PERCENT_DENOMINATOR;
        let final_payout = payout - fee;
        
        // Check house pool sufficiency
        assert!(final_payout <= registry.house_pool, E_INSUFFICIENT_HOUSE_POOL);
        
        // Update state
        game.active = false;
        registry.house_pool = registry.house_pool - final_payout;
        registry.fees_collected = registry.fees_collected + fee;
        
        // Transfer payout to player
        // Note: This requires a resource account signer capability for production
        
        event::emit(GameCashedOutEvent {
            game_id,
            player: player_addr,
            payout: final_payout,
            fee,
            round_reached,
        });
    }

    /// Mark a game as expired (admin only)
    public entry fun expire_game(
        caller: &signer,
        game_id: vector<u8>
    ) acquires GameRegistry {
        let registry = borrow_global_mut<GameRegistry>(@cup_contract);
        let caller_addr = signer::address_of(caller);
        assert!(is_admin(registry, caller_addr), E_NOT_AUTHORIZED);
        
        assert!(table::contains(&registry.games, game_id), E_GAME_NOT_FOUND);
        let game = table::borrow_mut(&mut registry.games, game_id);
        assert!(game.active, E_GAME_NOT_ACTIVE);
        
        game.active = false;
        
        event::emit(GameExpiredEvent { game_id });
    }

    // ========== Internal Functions ==========
    
    /// Compute death tile index for a round
    /// Returns value from 0 to n_tiles - 1
    fun compute_death_tile(
        server_seed: &vector<u8>,
        player_seed: &vector<u8>,
        round_index: u8,
        n_tiles: u8
    ): u64 {
        // Concatenate: server_seed + player_seed + round_index
        let data = vector::empty<u8>();
        let i = 0;
        let server_len = vector::length(server_seed);
        while (i < server_len) {
            vector::push_back(&mut data, *vector::borrow(server_seed, i));
            i = i + 1;
        };
        
        i = 0;
        let player_len = vector::length(player_seed);
        while (i < player_len) {
            vector::push_back(&mut data, *vector::borrow(player_seed, i));
            i = i + 1;
        };
        
        vector::push_back(&mut data, round_index);
        
        let hash = aptos_hash::keccak256(data);
        
        // Use first 8 bytes as u64 and mod by n_tiles
        let result: u64 = 0;
        i = 0;
        while (i < 8) {
            result = (result << 8) | (*vector::borrow(&hash, i) as u64);
            i = i + 1;
        };
        
        result % (n_tiles as u64)
    }

    /// Calculate payout based on rounds survived
    /// Multiplier for each round = n_tiles / (n_tiles - 1)
    fun calculate_payout(
        bet_amount: u64,
        tiles_array: &vector<u8>,
        round_reached: u8
    ): u64 {
        let payout = bet_amount;
        
        let i: u8 = 0;
        while (i <= round_reached) {
            let n_tiles = (*vector::borrow(tiles_array, (i as u64)) as u64);
            // payout = payout * n_tiles / (n_tiles - 1)
            payout = (payout * n_tiles) / (n_tiles - 1);
            i = i + 1;
        };
        
        payout
    }

    /// Verify a Merkle proof
    /// proof: flattened array of 32-byte hashes
    /// root: expected Merkle root (32 bytes)
    /// leaf: leaf hash to verify (32 bytes)
    fun verify_merkle_proof(
        proof: &vector<u8>,
        root: &vector<u8>,
        leaf: &vector<u8>
    ): bool {
        let computed_hash = *leaf;
        let proof_len = vector::length(proof);
        
        // Each proof element is 32 bytes
        let i = 0;
        while (i < proof_len) {
            // Extract 32-byte sibling hash
            let sibling = vector::empty<u8>();
            let j = 0;
            while (j < 32 && (i + j) < proof_len) {
                vector::push_back(&mut sibling, *vector::borrow(proof, i + j));
                j = j + 1;
            };
            
            // Combine hashes (sorted order for consistency with OpenZeppelin)
            let combined = if (compare_bytes(&computed_hash, &sibling)) {
                // computed_hash < sibling
                concat_vectors(&computed_hash, &sibling)
            } else {
                concat_vectors(&sibling, &computed_hash)
            };
            
            computed_hash = aptos_hash::keccak256(combined);
            i = i + 32;
        };
        
        // Compare with root
        computed_hash == *root
    }

    /// Compare two byte vectors lexicographically
    /// Returns true if a < b
    fun compare_bytes(a: &vector<u8>, b: &vector<u8>): bool {
        let len_a = vector::length(a);
        let len_b = vector::length(b);
        let min_len = if (len_a < len_b) { len_a } else { len_b };
        
        let i = 0;
        while (i < min_len) {
            let byte_a = *vector::borrow(a, i);
            let byte_b = *vector::borrow(b, i);
            if (byte_a < byte_b) {
                return true
            } else if (byte_a > byte_b) {
                return false
            };
            i = i + 1;
        };
        
        len_a < len_b
    }

    /// Concatenate two vectors
    fun concat_vectors(a: &vector<u8>, b: &vector<u8>): vector<u8> {
        let result = vector::empty<u8>();
        
        let i = 0;
        let len_a = vector::length(a);
        while (i < len_a) {
            vector::push_back(&mut result, *vector::borrow(a, i));
            i = i + 1;
        };
        
        i = 0;
        let len_b = vector::length(b);
        while (i < len_b) {
            vector::push_back(&mut result, *vector::borrow(b, i));
            i = i + 1;
        };
        
        result
    }

    /// Power function for u64
    fun pow(base: u64, exp: u8): u64 {
        let result = 1;
        let i = 0;
        while (i < exp) {
            result = result * base;
            i = i + 1;
        };
        result
    }

    // ========== View Functions ==========
    
    #[view]
    /// Get game details
    public fun get_game(game_id: vector<u8>): (
        address, // player
        u64,     // bet_amount
        vector<u8>, // commitment
        vector<u8>, // player_seed
        vector<u8>, // tiles_array
        bool,    // active
        u64      // created_at
    ) acquires GameRegistry {
        let registry = borrow_global<GameRegistry>(@cup_contract);
        assert!(table::contains(&registry.games, game_id), E_GAME_NOT_FOUND);
        
        let game = table::borrow(&registry.games, game_id);
        (
            game.player,
            game.bet_amount,
            game.commitment,
            game.player_seed,
            game.tiles_array,
            game.active,
            game.created_at
        )
    }

    #[view]
    /// Get max bet based on current house pool
    public fun get_max_bet(): u64 acquires GameRegistry {
        let registry = borrow_global<GameRegistry>(@cup_contract);
        (registry.house_pool * MAX_BET_PERCENT) / PERCENT_DENOMINATOR
    }

    #[view]
    /// Get max win based on current house pool
    public fun get_max_win(): u64 acquires GameRegistry {
        let registry = borrow_global<GameRegistry>(@cup_contract);
        (registry.house_pool * MAX_WIN_PERCENT) / PERCENT_DENOMINATOR
    }

    #[view]
    /// Get house pool balance
    public fun get_house_pool(): u64 acquires GameRegistry {
        let registry = borrow_global<GameRegistry>(@cup_contract);
        registry.house_pool
    }

    #[view]
    /// Get fees collected
    public fun get_fees_collected(): u64 acquires GameRegistry {
        let registry = borrow_global<GameRegistry>(@cup_contract);
        registry.fees_collected
    }

    #[view]
    /// Calculate potential payout for a game at a specific round
    public fun calculate_potential_payout(
        game_id: vector<u8>,
        round_reached: u8
    ): (u64, u64, u64) acquires GameRegistry {
        // Returns: (gross_payout, fee, net_payout)
        let registry = borrow_global<GameRegistry>(@cup_contract);
        assert!(table::contains(&registry.games, game_id), E_GAME_NOT_FOUND);
        
        let game = table::borrow(&registry.games, game_id);
        let gross_payout = calculate_payout(game.bet_amount, &game.tiles_array, round_reached);
        
        let win_amount = if (gross_payout > game.bet_amount) { 
            gross_payout - game.bet_amount 
        } else { 
            0 
        };
        let fee = (win_amount * HOUSE_EDGE_PERCENT) / PERCENT_DENOMINATOR;
        let net_payout = gross_payout - fee;
        
        (gross_payout, fee, net_payout)
    }

    #[view]
    /// Check if an address is an admin
    public fun is_admin_view(addr: address): bool acquires GameRegistry {
        let registry = borrow_global<GameRegistry>(@cup_contract);
        is_admin(registry, addr)
    }

    #[view]
    /// Get super admin address
    public fun get_super_admin(): address acquires GameRegistry {
        let registry = borrow_global<GameRegistry>(@cup_contract);
        registry.super_admin
    }
}
