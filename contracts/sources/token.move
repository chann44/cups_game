module cup_contract::cup_token {
    // main dependencies
    use std::signer;
    use std::option::{Self, Option};
    use std::string::{Self, String};
    use std::vector;
    use aptos_framework::fungible_asset::{Self, Metadata, MintRef, BurnRef, TransferRef};
    use aptos_framework::object::{Self, Object};
    use aptos_framework::primary_fungible_store;
    use aptos_framework::event;
    use aptos_std::debug;

    friend cup_contract::game;

    // Events
    #[event]
    struct CreateFAEvent has store, drop {
        creator_addr: address,
        fa_obj: Object<Metadata>,
        max_supply: Option<u128>,
        name: String,
        symbol: String,
        decimals: u8,
        icon_uri: String,
        project_uri: String,
        decimals_val: u8, // Added to fix unused var if needed or just keep original
    }

    #[event]
    struct MintEvent has store, drop {
        fa_obj: Object<Metadata>,
        user: address,
        amount: u64,
    }

    #[event]
    struct BurnEvent has store, drop {
        fa_obj: Object<Metadata>,
        user: address,
        amount: u64,
    }

    #[event]
    struct TransferEvent has store, drop {
        fa_obj: Object<Metadata>,
        sender: address,
        recipient: address,
        amount: u64,
    }

    /// Error codes
    const E_NOT_AUTHORIZED: u64 = 1;

    /// Constants
    const ICON_URL: vector<u8> = b"https://res.cloudinary.com/dyk5s8gbw/image/upload/v1717438870/fhpgfmybp1kz2en3pbte.png";
    const PROJECT_URL: vector<u8> = b"https://www.example.fi/";
    /// Structs
    struct FungibleAssetStore has key {
        mint_ref: MintRef,
        burn_ref: BurnRef,
        transfer_ref: TransferRef,
    }

    struct Registry has key {
        fa_objects: vector<Object<Metadata>>,
    }

    // fun init_module(sender: &signer) {
    //     debug::print(&string::utf8(b"Token Registry Initialized"));
    //     move_to(sender, Registry {
    //         fa_objects: vector::empty()
    //     });
    // }

    fun init_module(sender: &signer) {
        debug::print(&string::utf8(b"Token Registry Initialized"));
        move_to(sender, Registry {
            fa_objects: vector::empty()
        });
    }

    public fun create_fa(
        account: &signer,
        token_name: String,
        token_symbol: String,
        decimals: u8,
        max_supply: Option<u128>,
        icon_uri: String,
    ): Object<Metadata> acquires Registry {
        let account_addr = signer::address_of(account);
        //assert!(auth::is_authorized(account_addr), ERR_NOT_AUTHORIZED);
        
        let constructor_ref = &object::create_sticky_object(account_addr);
        let fa_object_signer = object::generate_signer(constructor_ref);
        
        primary_fungible_store::create_primary_store_enabled_fungible_asset(
            constructor_ref,
            max_supply,
            token_name,
            token_symbol,
            decimals,
            icon_uri,
            string::utf8(PROJECT_URL)
        );

        let mint_ref = fungible_asset::generate_mint_ref(constructor_ref);
        let burn_ref = fungible_asset::generate_burn_ref(constructor_ref);
        let transfer_ref = fungible_asset::generate_transfer_ref(constructor_ref);
        
        let metadata = object::object_from_constructor_ref<Metadata>(constructor_ref);

        move_to(&fa_object_signer, FungibleAssetStore {
            mint_ref,
            burn_ref,
            transfer_ref,
        });

        // Add to registry
        let registry = borrow_global_mut<Registry>(@cup_contract);
        vector::push_back(&mut registry.fa_objects, metadata);

        // Emit creation event
        event::emit(CreateFAEvent {
            creator_addr: account_addr,
            fa_obj: metadata,
            max_supply,
            name: token_name,
            symbol: token_symbol,
            decimals,
            icon_uri: string::utf8(ICON_URL),
            project_uri: string::utf8(PROJECT_URL),
            decimals_val: decimals,
        });

        metadata
    }

    public fun mint(
        account: &signer,
        fa_obj: Object<Metadata>,
        amount: u64
    ) acquires FungibleAssetStore {
        let sender = signer::address_of(account);
        //assert!(auth::is_authorized(sender), ERR_NOT_AUTHORIZED);
        let fa_store = borrow_global<FungibleAssetStore>(object::object_address(&fa_obj));
        primary_fungible_store::mint(&fa_store.mint_ref, sender, amount);

        event::emit(MintEvent {
            fa_obj,
            user:sender,
            amount:amount,
        });
    }

    public(friend) fun mint_to(
        fa_obj: Object<Metadata>,
        to: address,
        amount: u64
    ) acquires FungibleAssetStore {
        let fa_store = borrow_global<FungibleAssetStore>(object::object_address(&fa_obj));
        primary_fungible_store::mint(&fa_store.mint_ref, to, amount);

        event::emit(MintEvent {
            fa_obj,
            user: to,
            amount,
        });
    }

    public fun burn(
        token_owner: &signer,
        fa_obj: Object<Metadata>,
        amount: u64
    ) acquires FungibleAssetStore {
        let sender = signer::address_of(token_owner);
        //assert!(auth::is_authorized(sender), ERR_NOT_AUTHORIZED);
        let fa_store = borrow_global<FungibleAssetStore>(object::object_address(&fa_obj));
        primary_fungible_store::burn(&fa_store.burn_ref, sender, amount);

        event::emit(BurnEvent {
            fa_obj,
            user: sender,
            amount:amount,
        });
    }

    public fun safe_burn(
        account: &signer,
        fa_obj: Object<Metadata>,
        amount: u64
    ) acquires FungibleAssetStore {
        let sender = signer::address_of(account);
        //assert!(auth::is_authorized(sender), ERR_NOT_AUTHORIZED);
        
        let fa_store = borrow_global<FungibleAssetStore>(object::object_address(&fa_obj));
        let max_amount = primary_fungible_store::balance(sender, fa_obj);
        let burn_amount = if (amount > max_amount) max_amount else amount;
        
        if (burn_amount > 0) {
            primary_fungible_store::burn(&fa_store.burn_ref, sender, burn_amount);

            event::emit(BurnEvent {
                fa_obj,
                user: sender,
                amount: burn_amount,
            });
        };
    }

    public entry fun transfer(
        sender: &signer,
        fa_obj: Object<Metadata>,
        recipient: address,
        amount: u64
    ){
        let sender_addr = signer::address_of(sender);
        //assert!(auth::is_authorized(sender_addr), ERR_NOT_AUTHORIZED);
        primary_fungible_store::transfer(sender, fa_obj, recipient, amount);

        event::emit(TransferEvent {
            fa_obj,
            sender: sender_addr,
            recipient: recipient,
            amount: amount,
        });
    }
    
    public entry fun transfer_from_address(
        sender: &signer,
        fa_obj_address: address,
        recipient: address,
        amount: u64
    ){
        let sender_addr = signer::address_of(sender);
        let fa_obj = get_metadata(fa_obj_address);
        //assert!(auth::is_authorized(sender_addr), ERR_NOT_AUTHORIZED);
        primary_fungible_store::transfer(sender, fa_obj, recipient, amount);

        event::emit(TransferEvent {
            fa_obj,
            sender: sender_addr,
            recipient: recipient,
            amount: amount,
        });
    }
    fun get_metadata(metadata_address: address): Object<Metadata> {
        object::address_to_object<Metadata>(metadata_address)
    }

    // ================================= View Functions ================================== //

    #[view]
    public fun get_registry(): vector<Object<Metadata>> acquires Registry {
        let registry = borrow_global<Registry>(@cup_contract);
        registry.fa_objects
    }

    #[view]
    public fun total_supply(fa_obj: Object<Metadata>): u64 {
        let supply_opt = fungible_asset::supply(fa_obj);
        if (option::is_some(&supply_opt)) {
            (option::extract(&mut supply_opt) as u64)
        } else {
            0
        }
    }

    #[view]
    public fun balance_of(fa_obj: Object<Metadata>, addr: address): u64 {
        primary_fungible_store::balance(addr, fa_obj)
    }

    #[view]
    public fun get_token_info(fa_obj: Object<Metadata>): (String, String, u8) {
        let name = fungible_asset::name(fa_obj);
        let symbol = fungible_asset::symbol(fa_obj);
        let decimals = fungible_asset::decimals(fa_obj);
        (name, symbol, decimals)
    }

    #[test_only]
    public fun init_for_test(sender: &signer) {
        init_module(sender);
    }
}