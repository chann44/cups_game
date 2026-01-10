#[test_only]
module cup_contract::game_tests {
    use std::signer;
    use std::vector;
    use std::string;
    use std::option;
    use aptos_framework::object::{Self, Object};
    use aptos_framework::fungible_asset::{Self, Metadata};
    use aptos_framework::primary_fungible_store;
    use aptos_std::aptos_hash;
    use cup_contract::cup_token;
    use cup_contract::game;
    use aptos_framework::timestamp;

    // Test constants
    const ADMIN: address = @cup_contract;
    const PLAYER: address = @0x123;
    
    // Helper to setup the environment
    fun setup_env(framework: &signer, admin: &signer, player: &signer): Object<Metadata> {
        // Initialize timestamp for testing
        timestamp::set_time_has_started_for_testing(framework);

        // Initialize token registry for test
        cup_token::init_for_test(admin);

        // Create USDC using token module
        let usdc_metadata = cup_token::create_fa(
            admin,
            string::utf8(b"USDC Coin"),
            string::utf8(b"USDC"),
            6,
            option::none(),
            string::utf8(b"http://example.com/icon.png"),
        );
        
        // Initialize game module (Should mint 100,000 USDC to house pool)
        game::initialize(admin, usdc_metadata);
        
        // Fund player via faucet (Should mint 1,000 USDC)
        game::faucet(player);
        
        usdc_metadata
    }

    #[test(framework = @aptos_framework, admin = @cup_contract, player = @0x123)]
    fun test_e2e_game_flow(framework: &signer, admin: &signer, player: &signer) {
        let usdc = setup_env(framework, admin, player);
        
        // precise integer matching for 6 decimals
        let decimals_mul = 1000000;
        
        // Verify House Pool Initial Liquidity (100k)
        let house_pool = game::get_house_pool();
        assert!(house_pool == 100000 * decimals_mul, 100);
        
        // Verify Player Faucet Balance (1k)
        let player_addr = signer::address_of(player);
        let player_balance = primary_fungible_store::balance(player_addr, usdc);
        assert!(player_balance == 1000 * decimals_mul, 101);

        let game_id = x"01";
        let player_seed = x"1111"; // 2 bytes
        let _tiles_array = vector[3, 4, 5]; // 3 rounds
        let bet_amount = 5 * decimals_mul; // 5 USDC (max bet is 1% of 100k = 1000 USDC)
        
        // Construct Merkle Tree for testing
        // Round 0: 3 tiles. Player Seed: 1111. Let's pick server seed later.
        // We will "simulate" the server logic here to generate the commitment
        
        // Arbitrary server seed
        let server_seed = x"9999";
        
        // Leaf 0: round 0, 3 tiles
        let death_tile_0 = compute_death_tile_internal(&server_seed, &player_seed, 0, 3);
        let leaf_0 = compute_leaf_hash(0, 3, (death_tile_0 as u8));
        
        // Leaf 1: round 1, 4 tiles
        let death_tile_1 = compute_death_tile_internal(&server_seed, &player_seed, 1, 4);
        let leaf_1 = compute_leaf_hash(1, 4, (death_tile_1 as u8));
        
        // Leaf 2: round 2, 5 tiles
        let death_tile_2_idx = compute_death_tile_internal(&server_seed, &player_seed, 2, 5);
        let leaf_2 = compute_leaf_hash(2, 5, (death_tile_2_idx as u8));
        
        // Merkle Tree Construction (implied for small tree)
        // Let's just create a valid proof scenario for Round 0 (verification only needs root matching)
        // For simplicity in this test, we'll verify checking out at Round 0.
        // Tree:
        //       Root
        //      /    \
        //   H01      H2
        //   / \      |
        //  L0 L1     L2
        
        let _h_01 = hash_pair(&leaf_0, &leaf_1);
        let _unused_h_2 = leaf_2; // In a balanced tree L2 might be hashed with itself or specific padding, but let's assume standard behavior
        // Wait, standard Merkle tree usually handles odd leaves by duplicating or promoting. 
        // Game contract uses OpenZeppelin style verification which expects the proof to reconstruct the root.
        // If we cashout at round 0:
        // Proof for L0 is [L1, L2] ?? No, proof path depends on tree structure.
        // Let's assume a simpler tree structure for manual construction or just ONE round to test basics first.
        
        // Let's do a 2-round game (leaves 0 and 1) -> Root = Hash(L0, L1)
        let tiles_array_2 = vector[3, 4];
        let h_root = hash_pair(&leaf_0, &leaf_1);
        
        // Create Game
        game::create_game(
            player,
            game_id,
            h_root,
            player_seed,
            tiles_array_2,
            bet_amount
        );
        
        // Cashout at Round 0
        // Proof for L0 is just [L1]
        let proof_r0 = vector::empty<vector<u8>>();
        vector::push_back(&mut proof_r0, leaf_1);
        
        // Flatten proof: [len(proof), proof_elements...]
        // The contract expects `bytes32[][]` in Solidity which became `vector<vector<u8>>` in Move (vector of proofs)
        // `merkle_proofs_flat` in `cashout` signature:
        // `merkle_proofs_flat: vector<vector<u8>>` where each element is a hash node in the proof path?
        // Wait, checking `game.move`: 
        // `merkle_proofs_flat: vector<vector<u8>>`
        // Inside `cashout`: `let proof = vector::borrow(&merkle_proofs_flat, (i as u64));` 
        // Ah, the signature in `game.move` implementation I wrote:
        // `merkle_proofs_flat` is a `vector<vector<u8>>`. And `let proof = vector::borrow`... 
        // Wait, `verify_merkle_proof` takes `proof: &vector<u8>`. That suggests the inner element is `vector<u8>` which is a byte array.
        // But `verify_merkle_proof` iterates `i` by 32 bytes! 
        // So `proof` must be the CONCATENATED bytes of the proof path.
        // So `merkle_proofs_flat` is a Vector of "Proof Byte Arrays".
        // Index `i` corresponds to the proof for Round `i`.
        
        // So for Round 0 cashout:
        // We need proof for Round 0.
        // Proof for L0 in tree (L0, L1) is just L1.
        // So `proof_bytes` = L1.
        
        let proofs_collection = vector::empty<vector<u8>>();
        vector::push_back(&mut proofs_collection, leaf_1); // Proof for round 0
        
        game::cashout(
            player,
            game_id,
            0, // round_reached (0-indexed, so we beat round 0)
            server_seed,
            proofs_collection
        );
        
        // Verify payout
        // Bet 1.0. Round 0 tiles=3. Multiplier = 3/2 = 1.5. 
        // Gross = 1.5 USDC. Win = 0.5. Fee = 10% of 0.5 = 0.05. Net = 1.45.
        // Initial House: 1000. +Bet 1 = 1001. -Payout 1.45 = 999.55.
        
        let (gross, fee, net) = game::calculate_potential_payout(game_id, 0);
        assert!(gross == 7500000, 1);
        assert!(fee == 250000, 2);
        assert!(net == 7250000, 3);
    }
    
    // ========== Helpers duplicating internal logic for test verification ==========
    
    fun compute_death_tile_internal(
        server_seed: &vector<u8>,
        player_seed: &vector<u8>,
        round_index: u8,
        n_tiles: u8
    ): u64 {
        let data = vector::empty<u8>();
        vector::append(&mut data, *server_seed);
        vector::append(&mut data, *player_seed);
        vector::push_back(&mut data, round_index);
        
        let hash = aptos_hash::keccak256(data);
        
        let result: u64 = 0;
        let i = 0;
        while (i < 8) {
            result = (result << 8) | (*vector::borrow(&hash, i) as u64);
            i = i + 1;
        };
        
        result % (n_tiles as u64)
    }
    
    fun compute_leaf_hash(round: u8, n_tiles: u8, death_tile: u8): vector<u8> {
        let data = vector::empty<u8>();
        vector::push_back(&mut data, round);
        vector::push_back(&mut data, n_tiles);
        vector::push_back(&mut data, death_tile);
        aptos_hash::keccak256(data)
    }
    
    fun hash_pair(a: &vector<u8>, b: &vector<u8>): vector<u8> {
        if (compare_bytes(a, b)) {
            let data = *a;
            vector::append(&mut data, *b);
            aptos_hash::keccak256(data)
        } else {
            let data = *b;
            vector::append(&mut data, *a);
            aptos_hash::keccak256(data)
        }
    }
    
    fun compare_bytes(a: &vector<u8>, b: &vector<u8>): bool {
        let len = vector::length(a); 
        let i = 0;
        while (i < len) {
            let ba = *vector::borrow(a, i);
            let bb = *vector::borrow(b, i);
            if (ba < bb) return true;
            if (ba > bb) return false;
            i = i + 1;
        };
        false // Equal
    }
}
