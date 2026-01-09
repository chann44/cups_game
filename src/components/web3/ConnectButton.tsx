"use client";

import { usePrivy } from "@privy-io/react-auth";
import { Wallet, LogOut, ChevronDown } from "lucide-react";
import { useState } from "react";

export function ConnectButton() {
    const { login, logout, authenticated, user } = usePrivy();
    const [showDropdown, setShowDropdown] = useState(false);

    const truncateAddress = (address: string) => {
        return `${address.slice(0, 6)}...${address.slice(-4)}`;
    };

    const getDisplayName = () => {
        if (user?.wallet?.address) {
            return truncateAddress(user.wallet.address);
        }
        if (user?.email?.address) {
            return user.email.address;
        }
        return user?.id ? truncateAddress(user.id) : "Connected";
    };

    if (authenticated && user) {
        return (
            <div className="relative">
                <button
                    onClick={() => setShowDropdown(!showDropdown)}
                    className="neon-button flex items-center gap-2 !py-2 !px-4"
                >
                    <Wallet className="w-4 h-4" />
                    {getDisplayName()}
                    <ChevronDown className="w-4 h-4" />
                </button>
                {showDropdown && (
                    <div className="absolute right-0 top-full mt-2 bg-[#1a0b2e] border border-neon-pink rounded-lg p-2 min-w-[200px]">
                        <button
                            onClick={() => {
                                logout();
                                setShowDropdown(false);
                            }}
                            className="w-full flex items-center gap-2 px-4 py-2 text-white hover:bg-[#2a1b3e] rounded transition-colors"
                        >
                            <LogOut className="w-4 h-4" />
                            Disconnect
                        </button>
                    </div>
                )}
            </div>
        );
    }

    return (
        <div className="relative">
            <button
                onClick={login}
                className="neon-button flex items-center gap-2 !py-2 !px-4"
            >
                <Wallet className="w-4 h-4" />
                Connect
            </button>
        </div>
    );
}
