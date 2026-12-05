"use strict";

// Daily gift: a user below the threshold can claim the reward once every 24h.
// The balance is the trading wallet (user.money), the same money the stock
// command uses to buy shares.
const THRESHOLD = 2000000;
const REWARD = 10000000;
const COOLDOWN = 24 * 60 * 60 * 1000;
const SETTING_KEY = "gift_enabled";

function compact(value) {
	if (global.utils && typeof global.utils.formatCompact === "function")
		return global.utils.formatCompact(value);
	const n = Number(value) || 0;
	const abs = Math.abs(n);
	const units = [[1e12, "T"], [1e9, "B"], [1e6, "M"], [1e3, "K"]];
	for (const [unit, suffix] of units) {
		if (abs >= unit) return `${Number((n / unit).toFixed(2))}${suffix}`;
	}
	return String(Math.round(n));
}

function isAdmin(senderID) {
	const list = global.GoatBot && global.GoatBot.config && Array.isArray(global.GoatBot.config.adminBot)
		? global.GoatBot.config.adminBot
		: [];
	return list.map(String).includes(String(senderID));
}

function reply(ctx, body) {
	if (ctx.message && typeof ctx.message.reply === "function")
		return ctx.message.reply(body);
	return ctx.api.sendMessage(body, ctx.event.threadID, ctx.event.messageID);
}

function line() {
	return "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━";
}

module.exports = {
	config: {
		name: "gift",
		aliases: ["dailygift"],
		version: "1.0.0",
		author: "0xMr_King x",
		countDown: 5,
		role: 0,
		shortDescription: { en: "Claim a daily $10M gift when your trading balance is below $2M." },
		longDescription: { en: "Every user can claim $10M once every 24 hours, but only while their trading wallet is below $2M. Bot admins can turn the gift system on or off." },
		category: "economy",
		guide: {
			en: "{pn} - claim the gift\n{pn} status - show the gift status\n{pn} on - enable the gift system (admin only)\n{pn} off - disable the gift system (admin only)"
		}
	},

	onStart: async function ({ api, event, args, usersData, globalData, message }) {
		const ctx = { api, event, message };
		const sub = String(args[0] || "").toLowerCase();
		const enabled = (await globalData.get(SETTING_KEY, "data", true)) !== false;

		if (sub === "on" || sub === "off") {
			if (!isAdmin(event.senderID))
				return reply(ctx, "🔒 Only bot admins can change the gift system.");
			const next = sub === "on";
			await globalData.set(SETTING_KEY, next, "data");
			return reply(ctx, next ? "✅ Gift system is now ON." : "❌ Gift system is now OFF.");
		}

		if (sub === "status") {
			return reply(ctx,
				"🎁 GIFT STATUS\n" +
				line() + "\n" +
				"System: " + (enabled ? "🟢 ON" : "🔴 OFF") + "\n" +
				"Reward: $" + compact(REWARD) + "\n" +
				"Requirement: trading balance below $" + compact(THRESHOLD) + "\n" +
				"Cooldown: 24 hours"
			);
		}

		if (!enabled)
			return reply(ctx, "🔴 The gift system is currently disabled.");

		const senderID = event.senderID;
		const user = (await usersData.get(senderID)) || {};
		const wallet = Math.max(0, Math.floor(Number(user.money) || 0));
		const lastAt = Number(user.data && user.data.gift && user.data.gift.lastAt) || 0;
		const elapsed = Date.now() - lastAt;

		if (lastAt && elapsed < COOLDOWN) {
			const hours = ((COOLDOWN - elapsed) / 3600000).toFixed(1);
			return reply(ctx, "⏳ You already claimed today's gift.\nNext gift in ~" + hours + "h.");
		}

		if (wallet >= THRESHOLD) {
			return reply(ctx,
				"❌ Gift not available.\n" +
				"Your trading balance must be below $" + compact(THRESHOLD) + " to claim it.\n" +
				"🪙 Current balance: $" + compact(wallet)
			);
		}

		const newWallet = wallet + REWARD;
		await usersData.set(senderID, {
			money: newWallet,
			data: {
				...(user.data && typeof user.data === "object" ? user.data : {}),
				gift: { lastAt: Date.now() }
			}
		});

		return reply(ctx,
			"🎁 GIFT RECEIVED\n" +
			line() + "\n" +
			"💰 Reward: +$" + compact(REWARD) + "\n" +
			"🪙 New trading balance: $" + compact(newWallet) + "\n" +
			"🕒 Next gift: 24h later"
		);
	}
};
